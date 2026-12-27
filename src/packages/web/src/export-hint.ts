// The Export page's prompt while it is open, and what the page says once the zip is saved or the prompt copied (spec/behavior.md, Export). No DOM, tested.

import { Said, whyNot } from './plain.ts'

export const MAKING = 'Making the link…'
const NONE = 'There is no prompt now. Go back and open this page again.'

/** The prompt on the Export page: asked for as the page opens and again when the tab is back in front. `show` gets the text
 *  to show, and why there is none; an answer that changes nothing shows the same text again. */
export class Prompt {
  got: { prompt: string; until: string; missing: number } | null = null
  constructor(private ask: () => Promise<Response>, private show: (text: string, why?: unknown) => void, private now = () => Date.now()) {}
  /** There is a prompt, and its link still works. */
  works(): boolean { return !!this.got && Date.parse(this.got.until) > this.now() }
  async load() {
    if (this.got && !this.works()) { this.got = null; this.show(MAKING) }
    const res = await this.ask().catch(() => null), body = await res?.json().catch(() => null)
    if (res?.ok && body?.prompt) this.got = body
    // The server is away for a moment: the link at hand still works.
    else if (this.works() && !(res && res.status < 500)) return
    else { this.got = null; return this.show(NONE, new Said(whyNot(res, body))) }
    this.show(body.prompt)
  }
}

/** The hint: how many mocks the zip holds and what it is for, or, when some are linked but not drawn, who draws them. */
export function exportHint(file: string, drawn: number, missing: number): string {
  const mocks = `${drawn} ${drawn === 1 ? 'mock' : 'mocks'}`
  if (!missing) return `Saved ${file}: the whole project, ${mocks}, for your developer or your coding agent to build from.`
  const one = missing === 1
  return `Saved ${file}: ${mocks}. ${missing} more ${one ? 'is' : 'are'} linked but not drawn, and your agent is told to design ${one ? 'it' : 'them'} in the same style. `
    + `To decide how ${one ? 'it looks, open it' : 'they look, open them'} first.`
}

/** The hint once the prompt is copied: where it goes, and who draws the mocks that are linked but not drawn. */
export function copiedHint(missing: number): string {
  const one = missing === 1
  return `Prompt copied: paste it into your coding agent.${missing ? ` ${missing} ${one ? 'mock is' : 'mocks are'} linked but not drawn, so your agent has to design ${one ? 'it' : 'them'}.` : ''}`
}
