// New project's two panels, worked out with no page (spec/behavior.md, New project): which one is open and what
// the prompt box holds (`NewProject`), the grey line of the closed examples, and where their list is cut. menu.ts runs them.

import { sentenceKey, sentenceOf } from '@uxwoz/core/keys'

/** Try an example, or Describe your own: one of the two is always open. */
export type Panel = 'examples' | 'own'

type Store = { get: (k: string) => string | null; set: (k: string, v: string) => void }
const KEY = 'uxwoz:panel', KEPT = 'uxwoz:first'
/** A sentence sent whose project is not there yet, the tab that has it, whether New project was closed on it, and the
 *  size asked for (none in one kept before sizes counted): the same sentence at another size is another project. */
export type Kept = { text: string; tab: string; seen: boolean; size?: string }
/** The kept sentence's project is in Recent: the same sentence at the same size (a project with no size is every size). */
export const isThere = (k: Pick<Kept, 'text' | 'size'>, recent: { app: string; device?: string }[]) => {
  return recent.some((a) => sentenceKey(a.app) === sentenceKey(k.text) && (!k.size || !a.device || a.device === k.size))
}

/**
 * The prompt box and the open panel, by one rule: the box holds only what the person typed. Draw it takes the sentence
 * out (`send`); drawn, it is gone for good; not drawn, it comes back, and other words typed meanwhile wait until the
 * box is free again. Two texts are never joined. The sentence is also kept in this browser (`kept`) until its project is
 * there, so a page that closes does not lose it. `box` is the page's textarea; `taken` is called before each write to
 * it, so a voice still being heard stops; `tab` names this page; `size` is the size in Design for, `resize` sets it: a
 * sentence comes back with the size it was sent at. The end of a draw at one size says nothing of the same sentence sent
 * since at another.
 */
export class NewProject {
  /** Sentences sent and not settled yet, each with the size it was sent at last: the one being drawn, and one it took over from. */
  private drawing = new Map<string, string>()
  /** Texts that wait for the box, the next one last; one that was sent, with its size. */
  private waiting: { text: string; size?: string }[] = []
  /** An example started over and not there yet, and what Design for said then: it never goes through the box. */
  private over: { text: string; size: string; was: string } | null = null
  /** The name of a project started over, for the Home drawn in its place. */
  private name: { text: string; size: string; name: string } | null = null
  /** The panel opened last by a press: kept in this browser, and here too where its storage is blocked. */
  private last: Panel
  /** The panel a failure opened, until its text is drawn or the other panel is pressed. */
  private failure: { panel: Panel; text: string } | null = null

  constructor(private box: { value: string }, private store: Store, private taken = () => {}, readonly tab = Math.random().toString(36).slice(2), private size = () => '', private resize = (_: string) => {}) {
    this.last = store.get(KEY) === 'own' ? 'own' : 'examples'
  }

  /** The panel New project opens on: the examples the first time. */
  get panel(): Panel { return this.failure?.panel ?? this.last }

  press(p: Panel) {
    this.failure = null
    this.last = p
    this.store.set(KEY, p)
  }

  /** Draw it: the sentence leaves the box at once. */
  send() {
    const text = sentenceOf(this.box.value.trim())
    if (this.failure?.panel === 'own') this.failure.text = text
    this.again(text, this.size())
    this.put('')
    return text
  }

  /** Start over: its sentence counts as sent, though the box did not hold it; an example's stays in the list. `name`:
   *  the one its project had. */
  startOver(text: string, size = '', example = false, name = '') {
    this.name = name ? { text, size, name } : null
    if (example) this.over = { text, size, was: this.size() }
    else this.again(text, size)
  }
  /** A Home of `text` is stored: the name it takes over, once; '' for none. */
  takeName(text: string, size = ''): string {
    const n = this.name
    if (n?.text !== text || (n.size && size && n.size !== size)) return ''
    this.name = null
    return n.name
  }
  private again(text: string, size: string) {
    this.drawing.set(text, size)
    this.keep(text, false, size)
  }
  /** `text` was sent since at another size: what ended was not that. */
  private resent(text: string, size: string) { const now = this.drawing.get(text); return !!now && !!size && now !== size }

  /** The sentence whose project is not there yet, of this tab or another. */
  get kept(): Kept | null { try { return JSON.parse(this.store.get(KEPT) || 'null') } catch { return null } }
  /** The same when this tab has it. */
  get mine() { const k = this.kept; return k?.tab === this.tab ? k : null }
  private keep(text: string, seen: boolean, size = '') { this.store.set(KEPT, text && JSON.stringify({ text, tab: this.tab, seen, ...(size && { size }) })) }
  private forget(text: string) { if (this.kept?.text === text) this.store.set(KEPT, '') }

  /** The page starts, and the tab that had the sentence is gone: it is in the box again before anyone can type. */
  back({ text, seen, size }: Kept) {
    this.keep(text, seen, size)
    this.failed(text, false, size)
  }
  /** The box or Design for was changed: what the person makes of the kept sentence is kept in its place; emptied, nothing is. */
  edited() { const k = this.mine; if (k && !this.drawing.has(k.text)) this.keep(this.box.value.trim(), k.seen, this.size() || k.size) }
  /** New project was closed, or left for an example, with the sentence in the box: the next page puts it there without a word. */
  closed() { const k = this.mine; if (k && !this.drawing.has(k.text)) this.keep(k.text, true, k.size) }

  /** `text` was sent (at `size`) and is not settled. */
  sent(text: string, size = '') { return (this.drawing.has(text) || this.over?.text === text) && !this.resent(text, size) }
  /** A sentence was sent and its project (`app` is the open one's sentence, `size` its size) is not open yet: a second press of Draw it is no news. */
  opening(app: string | null, size = '') { return [...this.drawing.keys()].some((d) => d !== app || this.resent(d, size)) }

  /** The project of `text` is there, from the box or not: the text is nowhere here any more. */
  drawn(text: string, size = '') {
    if (this.resent(text, size)) return
    this.forget(text)
    this.drawing.delete(text)
    if (this.over?.text === text) this.over = null
    this.waiting = this.waiting.filter((w) => w.text !== text)
    if (this.failure?.text === text) this.failure = null
    if (this.box.value.trim() === text) this.put('')
    this.refill()
  }

  /** The first draw of `text` failed or was refused: it is in the box, also after a Start over, whose project is gone.
   *  Only an example (`example`) leaves the box alone: its sentence is in the list. Either way Design for has its size
   *  (`size`, where it was not sent from here). */
  failed(text: string, example: boolean, size = '') {
    const over = this.over?.text === text ? this.over : null
    if (over) this.over = null
    const at = this.drawing.get(text) || over?.size || size
    if (at) this.resize(at)
    if (!this.drawing.delete(text) && example) {
      this.failure = { panel: 'examples', text }
      return
    }
    this.failure = { panel: 'own', text }
    const typed = this.box.value
    if (typed.trim() === text) return
    if (typed.trim()) this.waiting.push({ text: typed })
    this.put(text)
  }

  /** The draw of `text` was left for another project: the text comes back quietly, after what the box holds. */
  left(text: string, size = '') {
    if (this.over?.text === text) {
      // Not over a size the person has picked since.
      if (this.over.size && this.size() === this.over.was) this.resize(this.over.size)
      this.over = null
    }
    if (this.resent(text, size)) return
    const at = this.drawing.get(text)
    if (!this.drawing.delete(text)) return
    this.forget(text)
    if (this.box.value.trim() !== text) this.waiting.push({ text, size: at })
    else if (at) this.resize(at)
    this.refill()
  }

  /** The person emptied the box: the text that waits comes back. */
  emptied() { if (!this.box.value) this.next() }

  /** The same with nobody typing, but not while a sentence is drawn: it may need the box. */
  private refill() { if (!this.drawing.size && !this.box.value.trim()) this.next() }

  private next() {
    const w = this.waiting.pop()
    if (!w) return
    this.put(w.text)
    if (w.size) this.resize(w.size)
  }

  private put(text: string) { this.taken(); this.box.value = text }
}

/** What the closed examples hold: "Plant care, Recipe box and 5 more". */
export const examplesLine = (labels: string[]) => `${labels[0]}, ${labels[2]} and ${labels.length - 2} more`

/** How tall the list is in `room`, given each row's bottom edge: all of it when it fits, else cut through a row's
 *  words, never between two rows, so it is clear there is more. */
export function cutHeight(room: number, bottoms: number[]): number {
  // A pixel less still fits: the rows' heights are fractions, and each edge is rounded.
  if (room >= (bottoms.at(-1) ?? 0) - 1) return room
  const between = bottoms.find((b) => room > b - 20 && room < b + 26)
  return between == null ? room : between - 20
}
