# UXWoz

*UXWoz* is short for *UX Wizard of Oz*, after the
[prototyping technique](https://en.wikipedia.org/wiki/Wizard_of_Oz_experiment) where a hidden person plays
the system. Here a model plays it: type a product idea, click around, and each screen you reach is drawn
on demand and kept; a roll of the dice draws another design. The result is a clickable mockup you can share for comments
or export for a coding agent.

![A sentence is typed, Home is drawn, a click draws the next screen, and Edit changes it](marketing/demo.gif)

## Run it

You need [bun](https://bun.sh). Every `bun` command runs from `src/`.

| To | Run | Needs |
|---|---|---|
| Look around on a made-up mockup | `bun install && bun run demo` | nothing: no keys, no model calls |
| Make your own mockups | `bun run dev`, then http://127.0.0.1:3000 | a root `.env` with `OPENROUTER_API_KEY` |
| Test and typecheck | `bun run check` | nothing: tests replay `cassettes/` offline |
| Check two-finger pan and pinch | `bun run touch:check` (with `PORT=3131 bun run demo` running) | Google Chrome; prints PASS or FAIL |
| Re-record after a prompt change | `bun run test:record` | the keys, a few cents |
| Re-record the examples (when Zel says so, or once at the end of an [autonomous session](process/autonomous-sessions.md); not after each prompt change) | `bun run starters:record` (or `… plants --device laptop` for some; one process a file, all at once, is much faster): each mock is checked in headless Chrome and drawn again when broken, three tries | the keys, Google Chrome, about $0.0035 a design (10 designs or more a file, 28 files) |
| Draw only some mocks of one recorded example again | `bun run starters:record words --device laptop --only result,leaderboard:result`: those mocks, in turn, each clicked from the mock after the colon (else from the first that links to it); every other mock stays as it is. A name may be new to the file, after the mock that leads to it. Read the new mocks and run it again if one is still wrong | the keys, Google Chrome, about $0.01 a mock |
| Check the recorded examples for broken mocks | `bun run starters:check`: one line a broken design, then PASS or FAIL | Google Chrome |

Your mockups are saved in `temp/screen-cache.json`. `PORT=3001` picks another port. Restart `bun run dev`
after adding a frontend file: live reload cannot add one.

## Find your way

| You want | Read |
|---|---|
| To change the code, as an agent or a person | [AGENTS.md](AGENTS.md): the code map, the seven parts, the rules |
| What the user sees and the system does | [spec/behavior.md](spec/behavior.md) |
| The HTTP API, types, env vars, tests | [spec/code-contract.md](spec/code-contract.md) |
| How a screen is generated, and the prompt | [spec/ui-generation.md](spec/ui-generation.md), [spec/prompt-screen.md](spec/prompt-screen.md) |
| Where the work stands | the latest file in [process/journal/](process/journal/) |
| Why it exists, and for whom | [process/uxwoz-product-brief.md](process/uxwoz-product-brief.md) |
| To let an agent work alone for hours | [process/autonomous-sessions.md](process/autonomous-sessions.md) |

```
spec/        what the app does
src/         the app, a bun workspace: packages/core (engine), packages/web (server and page), tests/, scripts/
cassettes/   recorded model replies the tests replay
recordings/  the starters' recorded designs, replayed in place of the model
tour/        the tour's five mocks and its rules, read by the server
issues/      bugs, features and decisions, one file each; finished ones in issues/done/
process/     product brief, autonomous sessions, writing style, journal
marketing/   pictures for the posts in process/marketing-plan.md, each drawing with its SVG
temp/        local scratch, ignored by git
```

### Removed, kept in Git

Each is one command away from the last commit that has it.

- **The design benchmark**, how a model was picked ([its plan](process/plans/2026-12-08-design-benchmark.md)):
  `git checkout 52dc26e -- src/scripts/bench src/tests/bench*.test.ts`, then the `bench` option in `providers.ts`,
  `generate.ts`, `server.ts` and `drawing.ts` from the same commit.
- **The direct OpenAI client**, unused since every model went through OpenRouter:
  `git show 52dc26e:src/packages/core/src/providers.ts` (`streamOpenAI`).
- **The migration from before format 8**, needed only to open a backup older than 2026-12-21's start-up pass that
  converted every saved file. In a worktree of the last commit that converts one, start that app on a copy of the
  backup; it saves the copy as format 8 at start:
  `git worktree add ../uxwoz-9a0ff64 9a0ff64 && cd ../uxwoz-9a0ff64/src && bun install --frozen-lockfile &&
  UXWOZ_CACHE_FILE=/path/to/copy.json bun run start` (stop it once it prints *UXWoz on …*).

## Host it

The app is one Bun process that writes one JSON file, so it needs one always-on machine with a disk.
These steps are for [Railway](https://railway.com) (Hobby plan); it reads the root `Dockerfile`.

1. **New Project**, **Deploy from GitHub repo**, pick this repo. Railway finds the `Dockerfile` and
   builds; a push to `main` deploys again. So that a push of issues, specs or tests alone does not
   restart the app, put this list in the service's **Settings**, *Watch Paths*: `src/packages/**`, `src/*.json`,
   `src/bun.lock`, `src/bunfig.toml`, `recordings/**`, `tour/**`, `Dockerfile`, `.dockerignore`.
2. On the service, **Variables**: add `OPENROUTER_API_KEY` and `UXWOZ_OWNER`, a long
   password you make up. Only a browser that opened `/?owner=<that password>` once can use the app and
   spend model credits.
3. Right-click the canvas, add a **Volume**, attach it to the service, mount path `/data`. The cache
   lives there and survives deploys.
4. **Settings**: under Networking, **Generate Domain**; set the healthcheck path to `/healthz`.
5. Open `https://<your domain>/?owner=<that password>`. Share links then start with that address.

To bring local mockups along, with the `railway` CLI linked to the project (`railway link`):

```bash
railway volume files upload temp/screen-cache.json /screen-cache.json --overwrite
```

Then redeploy the service so it reads the file. A deploy takes the app away for a few seconds, since
one machine holds the disk.

**Backups.** Railway's scheduled volume backups need its Pro plan, so the repo has its own:
`src/scripts/backup.sh` fetches the host's whole cache from `GET /api/backup` (owner only) into
`backups/`, which git ignores. Run it by hand, or weekly from a scheduler (cron, or launchd on a Mac). It reads these lines from a root `.env.local`, also ignored:

```
UXWOZ_BACKUP_URL=https://<your domain>
UXWOZ_BACKUP_OWNER=<that password>
UXWOZ_BACKUP_DELETE_OLD=1
UXWOZ_BACKUP_UMAMI=<the service instance ID of Umami's database>
```

The privacy page promises that backup copies are deleted after 60 days. Each run of the script deletes its
own copies older than 53 days, by the date in their names, so with a weekly run a copy is gone by day 60. A
failed backup does not stop this, as long as a newer copy remains; the last copies are never deleted. If runs
are missed, or no backup succeeds for weeks, copies stay longer. It deletes only with the third line; without
that line it lists what it would delete.

With the fourth line it also saves our visit counts, Umami's database, as `umami-<date>.dump`, over SSH with the key
`~/.ssh/uxwoz_railway_backup`, and keeps the copy only if PostgreSQL can read it back. After a good copy it deletes visit counts older than 2 years. Restore it into an empty database
with `pg_restore -d <address> <file>`.

To restore a copy of the app, upload it as above, or run locally on it: `UXWOZ_CACHE_FILE=../backups/<file> bun run dev`.
In public mode the backup is a `.zip`: `screen-cache.json`, `uxwoz.db` and `users/<id>.json`. Unzip it
and upload each file to the same path under `/data` (`/uxwoz.db`, `/users/<id>.json`).

**Open it to the public** ([spec/public.md](spec/public.md)). Add these variables, then redeploy:

| Variable | Value |
|---|---|
| `UXWOZ_PUBLIC` | `1`; the server will not start without `UXWOZ_OWNER` |
| `RESEND_API_KEY` | a sending-only key from Resend; without it sign-up answers *Sign-up is not set up yet.* |
| `UXWOZ_MAIL_FROM` | the sender of the emails, on a domain you have at Resend; default `UXWoz <hello@mail.uxwoz.com>` |
| `UXWOZ_ADMIN_EMAIL` | where requests for more credit go, one email an hour at most |
| `UXWOZ_URL` | the app's address in emails, default `https://app.uxwoz.com/` |
| `UXWOZ_ADDRESS_HEADER` | the header with a visitor's address, default `x-real-ip` |
| `UXWOZ_DB`, `UXWOZ_USERS_DIR` | default `uxwoz.db` and `users/` beside the cache file |

The owner's page is `/admin`. `/privacy` and `/about` are the same on every copy and speak of app.uxwoz.com: if you
open your own to the public, write your own in `src/packages/web/src/privacy.html` and `about.html`, change the
link a blocked person gets (`CLOSED` in `account.ts`), and put your address in place of `https://app.uxwoz.com/` in
`index.html` and in `APP_URL` in `server.ts`, or search engines will list our site for yours.

## Licence

[MIT](LICENSE). Four vendored pieces keep their own: the Fredoka font
([OFL](src/packages/web/src/design/brand/LICENSE-fredoka.md)), the Playpen Sans font of the Mockup
theme ([OFL](src/packages/web/themes/LICENSE-playpen-sans.txt)), Pico CSS
([MIT](src/packages/web/themes/LICENSE-pico.md)) and Umami's script
([MIT](src/packages/web/umami/LICENSE-umami.txt)).
