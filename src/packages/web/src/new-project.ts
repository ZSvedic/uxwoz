// New project's two panels, worked out with no page (spec/behavior.md, New project): which one is open and what
// the prompt box holds (`NewProject`), the grey line of the closed examples, and where their list is cut. menu.ts runs them.

/** Try an example, or Describe your own: one of the two is always open. */
export type Panel = 'examples' | 'own'

type Store = { get: (k: string) => string | null; set: (k: string, v: string) => void }
const KEY = 'uxwoz:panel', KEPT = 'uxwoz:first'
/** A sentence sent whose project is not there yet, the tab that has it, and whether New project was closed on it. */
export type Kept = { text: string; tab: string; seen: boolean }

/**
 * The prompt box and the open panel, by one rule: the box holds only what the person typed. Draw it takes the sentence
 * out (`send`); drawn, it is gone for good; not drawn, it comes back, and other words typed meanwhile wait until the
 * box is free again. Two texts are never joined. The sentence is also kept in this browser (`kept`) until its project is
 * there, so a page that closes does not lose it. `box` is the page's textarea; `taken` is called before each write to
 * it, so a voice still being heard stops; `tab` names this page.
 */
export class NewProject {
  /** Sentences sent and not settled yet: the one being drawn, and one it took over from. */
  private drawing = new Set<string>()
  /** Texts that wait for the box, the next one last. */
  private waiting: string[] = []
  /** The panel opened last by a press: kept in this browser, and here too where its storage is blocked. */
  private last: Panel
  /** The panel a failure opened, until its text is drawn or the other panel is pressed. */
  private failure: { panel: Panel; text: string } | null = null

  constructor(private box: { value: string }, private store: Store, private taken = () => {}, readonly tab = Math.random().toString(36).slice(2)) {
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
    const text = this.box.value.trim()
    if (this.failure?.panel === 'own') this.failure.text = text
    this.again(text)
    this.put('')
    return text
  }

  /** Start over: its sentence counts as sent, though the box did not hold it. */
  again(text: string) {
    this.drawing.add(text)
    this.keep(text)
  }

  /** The sentence whose project is not there yet, of this tab or another. */
  get kept(): Kept | null { try { return JSON.parse(this.store.get(KEPT) || 'null') } catch { return null } }
  /** The same when this tab has it. */
  get mine() { const k = this.kept; return k?.tab === this.tab ? k : null }
  private keep(text: string, seen = false) { this.store.set(KEPT, text && JSON.stringify({ text, tab: this.tab, seen })) }
  private forget(text: string) { if (this.kept?.text === text) this.keep('') }

  /** The page starts, and the tab that had the sentence is gone: it is in the box again before anyone can type. */
  back({ text, seen }: Kept) {
    this.keep(text, seen)
    this.failed(text, false)
  }
  /** The box was changed: what the person makes of the kept sentence is kept in its place; emptied, nothing is. */
  edited() { const k = this.mine; if (k && !this.drawing.has(k.text)) this.keep(this.box.value.trim(), k.seen) }
  /** New project was closed, or left for an example, with the sentence in the box: the next page puts it there without a word. */
  closed() { const k = this.mine; if (k && !this.drawing.has(k.text)) this.keep(k.text, true) }

  /** `text` was sent and is not settled. */
  sent(text: string) { return this.drawing.has(text) }
  /** A sentence was sent and its project (`app` is the open one) is not open yet: a second press of Draw it is no news. */
  opening(app: string | null) { return [...this.drawing].some((d) => d !== app) }

  /** The project of `text` is there, from the box or not: the text is nowhere here any more. */
  drawn(text: string) {
    this.forget(text)
    this.drawing.delete(text)
    this.waiting = this.waiting.filter((w) => w !== text)
    if (this.failure?.text === text) this.failure = null
    if (this.box.value.trim() === text) this.put('')
    this.refill()
  }

  /** The first draw of `text` failed or was refused: it is in the box, also after a Start over, whose project is gone.
   *  Only an example (`example`) leaves the box alone: its sentence is in the list. */
  failed(text: string, example: boolean) {
    if (!this.drawing.delete(text) && example) {
      this.failure = { panel: 'examples', text }
      return
    }
    this.failure = { panel: 'own', text }
    const typed = this.box.value
    if (typed.trim() === text) return
    if (typed.trim()) this.waiting.push(typed)
    this.put(text)
  }

  /** The draw of `text` was left for another project: the text comes back quietly, after what the box holds. */
  left(text: string) {
    if (!this.drawing.delete(text)) return
    this.forget(text)
    if (this.box.value.trim() !== text) this.waiting.push(text)
    this.refill()
  }

  /** The person emptied the box: the text that waits comes back. */
  emptied() { if (!this.box.value && this.waiting.length) this.put(this.waiting.pop()!) }

  /** The same with nobody typing, but not while a sentence is drawn: it may need the box. */
  private refill() { if (!this.drawing.size && !this.box.value.trim() && this.waiting.length) this.put(this.waiting.pop()!) }

  private put(text: string) { this.taken(); this.box.value = text }
}

/** What the closed examples hold: "Plant care, Recipe box and 5 more". */
export const examplesLine = (labels: string[]) => `${labels[0]}, ${labels[2]} and ${labels.length - 2} more`

/** How tall the list is in `room`, given each row's bottom edge: all of it when it fits, else cut through a row's
 *  words, never between two rows, so it is clear there is more. */
export function cutHeight(room: number, bottoms: number[]): number {
  if (room >= (bottoms.at(-1) ?? 0)) return room
  const between = bottoms.find((b) => room > b - 20 && room < b + 26)
  return between == null ? room : between - 20
}
