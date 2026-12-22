---
type: decision
status: done
priority: high
created: 2026-12-22
closed: 2026-12-22
---
# XWZ052 Privacy page: no name or email of the owner, and shown on a local copy too

The page showed Zel's name and an email address. **Since 2026-12-22 the live page shows the GitHub profile and GitHub Issues instead** (two settings at Railway, as plain text, not links). The rest of the new text is still to build. And on a local copy the *Privacy* link opens *Not found*.

## The new text (approved by Zel, 2026-12-22)

> # Privacy
>
> This page is about the public site, app.uxwoz.com: what it keeps about you, who else sees it, and for how long. The site is run by [ZSvedic](https://github.com/ZSvedic) on GitHub. If you run your own copy of UXWoz, everything stays on your computer, except what is sent to models that draw a mock.
>
> ## What is stored
>
> - Your email, once you register. It is used to send your sign-in code and to answer when you ask for more free credit. No newsletter.
> - What you type and make: your prompts, your projects and their mocks, your comments.
> - Your network address, scrambled, for one day only: it counts the free credit a network may use. Then it is thrown away.
> - Which steps of the app you took (picked a design, registered), and how many people took each step a day.
> - One cookie that keeps you signed in. No tracking and no ads.
>
> ## Who else handles it
>
> - Railway, the host that runs the server and keeps the files.
> - Resend, the mail service that sends the codes and the answers.
> - OpenRouter, which passes your prompts and the project they belong to on to the company whose model draws: OpenAI, or Anthropic when you choose its model. They do not get your email.
> - Hold to talk uses your browser's own speech recognition. Some browsers, such as Chrome, send the sound to their maker. UXWoz gets only the words.
>
> ## How long
>
> - Without an account, your projects are deleted 30 days after your last visit.
> - With an account, they stay until you delete it. **Delete my account**, in the account menu, removes your projects, your links and your account from the site at once.
> - Backup copies are deleted after 60 days.
>
> ## Questions and problems
>
> [Open an issue on GitHub](https://github.com/ZSvedic/uxwoz/issues). Issues are public, so do not write your email or anything private there.
>
> [Back to UXWoz](https://app.uxwoz.com/)

## What changed, and why

- **Name and email are gone.** The profile link replaces the name, GitHub Issues replaces the email. Issues are on for the repo; Discussions are off, and one place is enough.
- **"OpenAI, directly" was no longer true.** Every model now goes through OpenRouter.
- **Backups were not mentioned.** A weekly backup of the live data goes to Zel's Mac and is never deleted, the oldest from 2026-11-11. So "removes at once" was not the whole truth. The new line needs `backup.sh` to delete copies older than 60 days.
- **Voice was not mentioned.**

## What else to change

- **Always serve `/privacy`**, on a local copy too, with the same text.
- **A blocked person** is told *Write to <the email>*. That becomes the GitHub link.
- **Remove `UXWOZ_OPERATOR` and `UXWOZ_CONTACT`**, in the code and at Railway. Careful: with `UXWOZ_CONTACT` only emptied, today's code shows the admin's email instead.
- After that no page or message shows the admin's email. The app's emails come from `hello@mail.uxwoz.com` already, and the repo and its commits do not hold Zel's address.

## Good to know

- **The law may ask for more.** In the EU a site that keeps emails usually has to say who runs it and give a contact, and a GitHub profile may not be enough. This is not legal advice. A forwarding address such as `privacy@uxwoz.com` would cover the contact without showing the real one; the domain receives no mail today, so it would have to be set up.

## Done means

- Tests: `/privacy` opens with public mode off and on; no admin email in the page or in a blocked person's message; the GitHub links are there.
- `spec/behavior.md`, `spec/public.md` and `README.md` updated; the two variables gone from Railway after the deploy.
- Old backups: ask Zel before the first deletion.

## Thread
- 2026-12-22 Claude: resolved. live since 2026-12-22, 17:02, and checked on app.uxwoz.com.
- 2026-12-22 Claude: built, checked and merged; goes live with the next push. Zel said yes to deleting old backups.
- 2026-12-22 Zel: approved the text, with *to models that draw* in the first paragraph.
- 2026-12-22 Claude: at Zel's word, changed `UXWOZ_OPERATOR` and `UXWOZ_CONTACT` at Railway and checked the live page: no name, no email. A blocked person is now sent to GitHub Issues too.
- 2026-12-22 Zel: show the page on a local copy too. It gives my name and email to spammers: link to my GitHub profile and to GitHub Issues or Discussions instead, and propose a new text.
- 2026-12-22 Zel: why does a local copy have no privacy page?
- 2026-12-22 Claude: checked on the demo: the link shows, the page is a 404. The server adds the page only in public mode (`publicRoutes` in `server.ts`).
