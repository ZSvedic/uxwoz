// A request's body: read whole however it is cut, each piece copied as it comes.
import { expect, test } from 'bun:test'
import { BODY_MAX, bodyOf, bounded } from '../packages/web/src/body.ts'

/** A request whose body comes one byte at a time, every byte in the same piece of memory. */
function byByte(text: string) {
  const bytes = new TextEncoder().encode(text), piece = new Uint8Array(1)
  let at = 0
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (at === bytes.length) return c.close()
      piece[0] = bytes[at++]!
      c.enqueue(piece)
    },
  }, { highWaterMark: 0 })
  return new Request('http://x/', { method: 'POST', body, duplex: 'half' } as RequestInit)
}

test('a body in one-byte pieces is read whole, and no piece is kept', async () => {
  expect(await bodyOf(byByte('{"name":"Žuti čaj ☕"}'))).toEqual({ name: 'Žuti čaj ☕' })
})

test('a body of exactly the limit is taken, one byte more is 413', async () => {
  const run = bounded({ '/x': () => new Response('ok') })['/x'] as unknown as (r: Request) => Promise<Response>
  const of = (n: number) => new Request('http://x/', { method: 'POST', body: 'a'.repeat(n) })
  expect((await run(of(BODY_MAX))).status).toBe(200)
  expect((await run(of(BODY_MAX + 1))).status).toBe(413)
})
