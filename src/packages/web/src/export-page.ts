// The menu's Export project page (spec/behavior.md, Export): the prompt for a coding agent, which reads the project from a
// temporary link (handout.ts makes both), and the zip.

import { count } from './analytics.ts'
import { button, el } from './boxes.ts'
import { copiedHint, exportHint } from './export-hint.ts'
import { failed, hint, post } from './net.ts'
import { Said, whyNot } from './plain.ts'
import { copyPrompt } from './sharing.ts'
import { state } from './state.ts'

interface Handout { prompt: string; missing: number }

/** The page. The prompt is asked for as it opens, so Copy has it at hand: Safari refuses the clipboard to a press that waits first. */
export function exportPage(app: string): HTMLElement[] {
  let got: Handout | null = null
  const words = el('div', 'paste', 'Making the link…')
  const give: HTMLButtonElement = button('Copy prompt', 'Copy the prompt, to paste into your coding agent', async () => {
    if (got && await copyPrompt(words, give, copiedHint(got.missing))) count('copy-prompt', { 'all drawn': got.missing ? 'no' : 'yes' })
  }, 'primary')
  give.disabled = true
  post('/api/handout', { app }).then(async (res) => {
    const body = await res.json().catch(() => null)
    if (!res.ok || !body?.prompt) throw new Said(whyNot(res, body))
    got = body
    words.textContent = body.prompt
    give.disabled = false
  }).catch((e) => {
    words.textContent = 'There is no prompt now. Go back and open this page again.'
    failed('make the prompt', e)
  })
  return [
    el('h4', '', 'Copy a prompt for your coding agent'),
    el('small', '', 'Paste it into Codex, Claude Code, Antigravity or another agent. It reads your project from a link that works for 7 days. Anyone with the link can read it.'),
    words, give,
    el('h4', '', 'Download a zip'),
    el('small', '', 'The same project as files, to keep or to send.'),
    el('div', 'share-link', button('Download', 'Download the sentence, the rules and every mock as a zip', () => download(app))),
  ]
}

/** The whole project as a zip from the server; a hint names the file, what it holds and the mocks it lacks (`exportHint`). */
function download(app: string) {
  if (app !== state.app) return
  fetch(`/api/export?app=${encodeURIComponent(app)}`).then(async (res) => {
    if (!res.ok) throw new Said(whyNot(res, await res.json().catch(() => null)))
    const a = el('a')
    a.download = res.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'project.zip'
    a.href = URL.createObjectURL(await res.blob())
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    // The zip's own counts: another project may be open by now, or this one changed in another tab.
    const drawn = Number(res.headers.get('X-UXWoz-Drawn')), missing = Number(res.headers.get('X-UXWoz-Missing'))
    count('export', { 'all drawn': missing ? 'no' : 'yes' })
    hint(exportHint(a.download, drawn, missing), { ms: missing ? 14000 : 8000 })
  }).catch((e) => failed('export the project', e))
}
