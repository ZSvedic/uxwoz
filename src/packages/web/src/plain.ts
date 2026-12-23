// What the red pill and the hint say of a failure, in plain words, and how high they stand (imports nothing, tested).

/** Words meant for people (the server's `error`, drawing.ts's `plainOf`, a line of our own): shown as they are. */
export class Said extends Error {
  /** `refused`: the server did not start it (a limit, a budget, one at a time), rather than fail at it. */
  constructor(message: string, readonly refused = false) { super(message) }
}

const NO_ANSWER = 'no answer from the server, try again'
/** What the red pill says: ours as written; a fetch that failed or a reply that did not parse never in its own text. */
export const couldNot = (what: string, err?: unknown) => `Could not ${what}: ${err instanceof Said ? err.message : NO_ANSWER}`
/** Why a request was not done: the words in the server's reply (`body`, null when it has none), else ours. */
export const whyNot = (res: object | null | undefined, body: { error?: unknown } | null | undefined) =>
  typeof body?.error === 'string' ? body.error : res ? 'the server had a problem, try again' : NO_ANSWER

/** The pill's distance from the canvas's bottom, and the least it has there, in px. */
export const PILL_BOTTOM = 14, PILL_LEAST = 4
/** How far up a pill `h` high stands on a canvas that ends at `end`, so it covers none of the buttons (`acts`) in its
 *  way: below them, closer to the edge if need be, else right above them. */
export function pillBottom(h: number, end: number, acts: { top: number; bottom: number }[]): number {
  const room = Math.floor(end - Math.max(-Infinity, ...acts.map((b) => b.bottom)) - h)
  return room >= PILL_LEAST ? Math.min(PILL_BOTTOM, room) : end - Math.min(...acts.map((b) => b.top)) + 8
}
