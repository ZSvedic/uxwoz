// New project's two panels, worked out with no page (spec/behavior.md, New project): which one is open, the grey line
// of the closed examples, what a failed first draw puts back, and where the list of examples is cut. menu.ts runs them.

/** Try an example, or Describe your own: one of the two is always open. */
export type Panel = 'examples' | 'own'

type Store = { get: (k: string) => string | null; set: (k: string, v: string) => void }
const KEY = 'uxwoz:panel'
/** The panel opened last in this browser; the examples the first time. */
export const lastPanel = (s: Pick<Store, 'get'>): Panel => (s.get(KEY) === 'own' ? 'own' : 'examples')
export const keepPanel = (s: Pick<Store, 'set'>, p: Panel) => s.set(KEY, p)

/** What the closed examples hold: "Plant care, Recipe box and 5 more". */
export const examplesLine = (labels: string[]) => `${labels[0]}, ${labels[2]} and ${labels.length - 2} more`

/**
 * After a first draw that failed: its sentence is in Describe your own. Words typed there since are never lost: they
 * stay under the sentence, or alone when what failed was an example, which is one tap away in the examples.
 */
export function afterFail(failed: string, typed: string, isExample: boolean): { panel: Panel; text: string } {
  const other = typed.trim() && typed.trim() !== failed.trim()
  if (!other) return { panel: 'own', text: failed }
  return isExample ? { panel: 'examples', text: typed } : { panel: 'own', text: `${failed}\n${typed}` }
}

/** How tall the list is in `room`, given each row's bottom edge: all of it when it fits, else cut through a row's
 *  words, never between two rows, so it is clear there is more. */
export function cutHeight(room: number, bottoms: number[]): number {
  if (room >= (bottoms.at(-1) ?? 0)) return room
  const between = bottoms.find((b) => room > b - 20 && room < b + 26)
  return between == null ? room : between - 20
}
