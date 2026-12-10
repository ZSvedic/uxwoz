# Open-weight models against Terra: one matches it, two do not

## Overview

You asked whether an open-weight model can draw mocks as well and as fast as GPT-6.1 Terra for less
money. We had never tested one. On 9 December, 19:40 to 20:00, I read the lists, timed ten models
and had the judges compare the best three with Terra. At 20:55 you said yes to the recommendation:
DeepSeek V4.1 Flash is the chooser's sixth and last model. On 10 December at 09:51 you said
release, and it is live.

- **DeepSeek V4.1 Flash matches Terra's designs and costs a quarter less**: 0.24 cents a mock
  against 0.31. The two judges outside Terra's family chose it on 53 of 100 pairs.
- **It is as fast to the finished mock and slower to the first stroke.** Six draws at once: done in
  7.2 s (Terra 6.2 s), first stroke after 5.6 s (Terra 1.6 s). Alone: 3.6 s and 2.7 s.
- **GLM-5.4 and MiMo V2.6 Flash draw in 2.5 s and lose to Terra** on three pairs of four. GLM-5.4
  lands at Haiku's level and costs more than Terra; MiMo lands under Haiku.
- **Recommendation: add DeepSeek V4.1 Flash to the owner's chooser. Terra stays the default and
  the public's model.** The saving is 0.07 cents on a public mock of 0.8 cents, the result is one
  round of 50 pairs with judges that disagree, and the late first stroke shows on screen.
- **Spent: $6.8 of the $10** (OpenRouter $6.7, of which the judges $5.94; OpenAI 10 cents). The
  OpenRouter account had $12.05 of credit left at 20:00.

| Setting | Outside rating (95%) | Wins against Terra | Done, median / slowest tenth | First stroke | Cents a mock |
|---|---:|---:|---:|---:|---:|
| GPT-6.2 Sol, low | 1141 (1126-1163) | 61% (round 4) | 8.8 s / 12.7 s | 1.0 s | 0.66 |
| **DeepSeek V4.1 Flash, low** | 1094 (1042-1148) | 53% | 7.2 s / 11.4 s | 5.6 s | 0.24 |
| GPT-6.1 Terra, low | 1090 (1048-1142) | | 6.2 s / 10.9 s | 1.6 s | 0.31 |
| Sonnet 5.5, minimal | 950 (916-984) | 35% (round 4) | 4.3 s / 6.0 s | 0.6 s | 0.88 |
| **GLM-5.4, low** | 937 (834-996) | 26% | 2.6 s / 3.4 s | 0.6 s | 0.41 |
| Haiku 5.5 | 921 (843-984) | 30% (round 4) | 3.2 s / 5.1 s | 0.7 s | 0.05 |
| **MiMo V2.6 Flash** | 867 (807-923) | 20% | 2.2 s / 3.7 s | 1.0 s | 0.07 |

The ratings sit 25 points over round 4's for the same votes (Terra was 1065, Sol 1115, Haiku 895):
the mean of 1000 is now over seven settings. *Wins against Terra* for the three new models counts
the Sonnet and the Hydrogen judge. The pages: `temp/bench/r5/result.html`.

## Log

### Step 1: the lists, free

OpenRouter lists 149 models with open weights. I read every provider of the 73 from March on (price, the
last half hour's speed and wait for the first token) and Artificial Analysis's Intelligence Index.
On that index Sol 6.2 has 57, Terra 51 and Haiku 37, each at its highest thinking. Artificial
Analysis shows no coding score per model any more: its coding index rates coding agents.

*On paper* is the first token plus 2,500 tokens at the host's median speed.

| Model | Host pinned | $ in / out per 1M | On paper | Index | Why it is in |
|---|---|---:|---:|---:|---|
| DeepSeek V4.1 Flash 1017 | Nebius | 0.30 / 1.20 | 10.2 s | 32 | best score that is cheap and fast; 56 hosts |
| Qwen3.8 27B | Cerebras | 0.99 / 1.49 | 4.3 s | none | the fastest host of all, 620 tokens a second |
| GLM-5.3 Flash | Reka | 0.22 / 0.75 | 9.5 s | 28 | every rule holds |
| MiMo V2.6 Flash | Featherless | 0.25 / 0.80 | 8.6 s | 27 | every rule holds; its host was up 94% of the day |
| Beam 1.0 | Baseten | 0.40 / 1.20 | 6.8 s | 18 | fast, low score |
| Nemotron 3.5 Super VL | Baseten | 0.20 / 0.50 | 5.9 s | 14 | fast, low score |
| Inkling 2 Small | Modal | 0.30 / 1.00 | 11.5 s | 31 | good score, a little over 10 s |
| Step 5 | Together | 1.00 / 2.70 | 15.1 s | 40 | best score inside the price |
| GLM-5.4 | PrimeIntellect | 1.20 / 4.00 | 14.7 s | 42 | best open score near the price; input is 20 cents over |
| MiniMax M3.1 Flash | Inferact | 0.14 / 0.54 | 18.2 s | 29 | MiniMax's open model, cheap |

Six met every rule on paper. Inkling, Step 5, GLM-5.4 and MiniMax bend one each, named above: with
six the best scores would have stayed untested.

Dropped:

- Kimi K3.1 Pro (index 47, the best open model): $2 and $10 or more at every host, 21 s.
- MiniMax M4 (47), Qwen4 Max (43), Muse Ember 1.1 (41): the weights are not open.
- Amazon Ergo (38): it always thinks, and no level can be set.
- Tencent Hy4 (35), Ling 3.2 Flash (33): 25 s at the fastest host.
- ERNIE 5.5 Flash (31): one host, 16 s, its slowest tenth 48 s.
- MiMo V2.6 Pro (30), Qwen3.8 Flash (28), Mistral Large 4 (26): 32 to 53 s.
- Muse Spark Open (25), Meta's open model: $1.25 and $4.25. Llama 4 has no score on today's index.
- Qwen4 35B (25), Hy4 Flash (24), DeepSeek V4 Pro (23): 15 to 25 s, and a better model of the
  same maker is in.
- Gemma 4, gpt-oss-120b, Mistral Small 4, Nemotron 3.5 Lightning, LFM3: index 4 to 6.

### Step 2: each model alone, 24 mocks, 57 cents

All ten took their thinking value in the probe; MiMo's host answered *produced no output* once and
worked on the second try. Then `time-model.ts`, one call at a time, and `mock-check.ts` on the mocks.

| Setting | Mocks | Failed | Past 20 s | Median | Slowest tenth | First stroke | Cents a mock | Broken |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `nemotron` | 24 | 0 | 0 | 0.9 s | 1.4 s | 0.4 s | 0.06 | 0 |
| `qwen27` | 21 | 0 | 0 | 1.1 s | 1.5 s | 1.0 s | 0.52 | 0 |
| `glm53f` | 21 | 1 | 0 | 1.4 s | 1.9 s | 0.6 s | 0.06 | 2 (a script, too wide) |
| `mimo` | 22 | 0 | 0 | 1.7 s | 2.9 s | 1.0 s | 0.06 | 0 |
| `inkling`, second run | 24 | 0 | 0 | 2.2 s | 3.2 s | 0.9 s | 0.12 | 1 (too wide) |
| `glm54` | 14 | 0 | 0 | 2.7 s | 3.9 s | 0.7 s | 0.48 | 0 |
| `beam` | 24 | 0 | 0 | 2.8 s | 4.2 s | 2.5 s | 0.22 | 1 (too wide) |
| `step5` | 21 | 0 | 0 | 3.3 s | 8.5 s | 0.7 s | 0.51 | 1 (too wide) |
| `ds41` | 23 | 0 | 0 | 3.6 s | 5.7 s | 2.7 s | 0.20 | 0 |
| `m31f` | 21 | 0 | 0 | 6.0 s | 7.6 s | 2.7 s | 0.06 | 1 (too wide) |

- **Every model is fast enough.** A mock is about 1,700 characters, some 600 tokens, a quarter of
  the 2,500 the paper rule assumed. No mock passed 20 s.
- **Inkling's first run failed 7 of 9**: Modal answered 429, *rate-limited upstream*, while the
  nine other models ran beside it. Alone it drew 24 of 24. GLM-5.3 Flash lost one Home the same way.
- **Three cost more than Terra**: Qwen at Cerebras, Step 5 and GLM-5.4, about 0.5 cents. The prompt
  costs, about 4,000 tokens on every call: Terra's is cached at a twentieth of the price, and
  Cerebras gives no such discount.
- Fewer than 24 mocks: a Home linked fewer than three screens with a prompt. GLM-5.4's Homes did
  that most.
- The mock too wide is the same for four models: the runner's training calendar on a small phone.

### Step 3: the judged round, `temp/bench/r5`, $6.2

The three finalists, one per price: GLM-5.4 (the best score), DeepSeek V4.1 Flash (the best score
under Terra's price), MiMo V2.6 Flash (Haiku's price, no broken mock). Each drew the 42 mocks of
round 4, from the same frozen Homes and follow-ups. 126 mocks, none failed, none past 20 s.

Decisions:

1. **Each finalist met Terra only**: 42 pairs and 8 swapped, three judges, 447 votes. A round like
   round 4, every pair among five settings, costs about $19 at 3.9 cents a pair: more than the
   $10 and more than the credit. So a new model's rating hangs on its pairs with Terra.
2. **Round 4's mocks, pictures and votes are copied into r5** for Haiku, Sol, Sonnet and Terra.
   None was drawn or judged again, and all seven settings are on one scale.
3. **DeepSeek is pinned to Nebius, not to a fast tier.** Baseten's fast tier is twice the price,
   and the benchmark takes no paid speed tier.
4. **Low thinking where a model offers levels**, as Terra has; off for MiMo and Nemotron.

What the judges said about DeepSeek against Terra, 50 pairs each:

| Judge | For DeepSeek | For Terra |
|---|---:|---:|
| Sonnet | 31 | 19 |
| Hydrogen | 22 | 28 |
| Sol, of Terra's family | 14 | 36 |

The Sol judge votes for its own family on 81% of mixed pairs where the two others do on 65%, so its
votes stay out of the Outside rating. Counting all three, DeepSeek wins 45%.

Broken mocks of 42: DeepSeek one too wide; GLM-5.4 one script error and two too wide; MiMo none.

### What changed in the code

- `scripts/bench/settings.ts`: ten rows, one per open model, family `open:<host>`. `draw.ts` with
  no `--settings` now draws all sixteen: name the settings.
- `scripts/time-model.ts <setting> <folder>` keeps its caches in the folder.
- `scripts/mock-check.ts --caches <folder>` checks those mocks and prints one `CHECK` line.
- The data: `temp/bench/timing/open/` (logs, caches, `runs.jsonl`), `temp/bench/r5/`.

### After your yes: DeepSeek in the chooser

- `deepseek-v4.1-flash` in `models.ts`, last of the six screen models: the benchmark's `ds41` call
  (OpenRouter, upstream `nebius/fp4`, low thinking, 16,000 tokens). Terra stays the default and the
  public's one model, so the privacy page is as it was.
- The spec names six models; `cassettes/generate-screen.json` is recorded again with the sixth
  (5 cents). `bun run check` green, 497 tests.
- The look on port 3210: the menu's chooser lists the six, DeepSeek last. It drew a dog walker's
  Home on a small phone in 4.1 s, first stroke after 3.5 s, for 0.17 cents.

### Released, 10 December 09:51

- A fresh backup of the live site first (`backups/screen-cache-2026-12-10-0951.zip`), `bun run
  check` green, then `main` moved forward to `943830c` and pushed. Railway's deploy was SUCCESS
  in 36 s.
- The live site answers. A visitor is offered GPT-6.1 Terra alone, the owner the six with DeepSeek
  V4.1 Flash last, Terra the default for both. The privacy sentence is as it was. The server's log
  has no error.
- Not done on the live site: a mock drawn by DeepSeek. It would cost 0.2 cents and leave a project
  among yours. The live key is on the account that drew with it locally.
- The OpenRouter account had $11.98 of credit left before the push.

### Left open

- **DeepSeek with thinking off** would bring the first stroke under a second and cost less. Whether
  its designs hold is not known: 42 mocks and 50 pairs against Terra, about $2.
- **Hosts throttle.** Modal and Reka refused calls in three minutes of light use. A model in the
  chooser needs a second host in its order, which the app's call does not allow today
  (`allow_fallbacks: false`).
- Step 5, Inkling and MiniMax M3.1 Flash passed step 2 and were not judged.
- A model in the chooser for the public would add its host to the privacy page. For the owner's
  chooser nothing there changes.
