// A request's body: read once, at most BODY_MAX bytes, as JSON. server.ts puts `bounded` around every route; the
// routes read the body with `bodyOf`, never from the request itself.

/** The most bytes a request's body may have, whether or not its length is stated. */
export const BODY_MAX = 64 * 1024

const bodies = new WeakMap<Request, Promise<string | null>>()

/** The body's text ('' when there is none), or null when it is over the limit: reading stops there. */
function textOf(req: Request): Promise<string | null> {
  let text = bodies.get(req)
  if (!text) bodies.set(req, (text = read(req)))
  return text
}

async function read(req: Request): Promise<string | null> {
  if (!req.body) return ''
  const reader = req.body.getReader(), all = new Uint8Array(BODY_MAX)
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return new TextDecoder().decode(all.subarray(0, size))
      if (size + value.byteLength > BODY_MAX) {
        void reader.cancel().catch(() => {})
        return null
      }
      all.set(value, size) // Copied: no piece is kept.
      size += value.byteLength
    }
  } catch { return '' } // The sender left.
}

/** The body as JSON; undefined when it is not JSON. */
export async function bodyOf(req: Request): Promise<any> {
  try { return JSON.parse(await textOf(req) ?? '') } catch { return undefined }
}

/** Put another body in the request's place, for everything that reads it after. */
export const setBody = (req: Request, b: unknown) => void bodies.set(req, Promise.resolve(JSON.stringify(b)))

/** Every route, answering 413 to a body over the limit. */
export function bounded<T extends Record<string, any>>(routes: T): T {
  const wrap = (run: (...a: any[]) => unknown) => async (req: Request, ...rest: unknown[]) =>
    await textOf(req) === null ? Response.json({ error: `a request's body must be at most ${BODY_MAX / 1024} KB` }, { status: 413, headers: { Connection: 'close' } }) : run(req, ...rest)
  return Object.fromEntries(Object.entries(routes).map(([path, r]) => [path,
    typeof r === 'function' ? wrap(r)
    : typeof r?.POST === 'function' ? Object.fromEntries(Object.entries(r).map(([m, f]) => [m, typeof f === 'function' ? wrap(f as any) : f]))
    : r])) as T
}
