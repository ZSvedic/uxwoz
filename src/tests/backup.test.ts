// src/scripts/backup.sh on a folder of its own with a fake host: it saves a copy, and copies older than 53 days go only
// when .env.local says so.
import { afterAll, beforeEach, expect, test } from 'bun:test'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

let body = '{"screens":[]}'
const host = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response(body) })
afterAll(() => { host.stop(true) })

const dayAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const OLD = [`screen-cache-${dayAgo(54)}-1000.zip`, `screen-cache-${dayAgo(200)}-1000.json`]
const KEPT = [`screen-cache-${dayAgo(53)}-1000.zip`, 'backup.log', 'screen-cache-2020-01-01-1000.zip.keep', 'my-screen-cache-2020-01-01-1000.zip', 'screen-cache-2020-01-01.zip', 'database-2020-01-01-1000.zip']
let root: string
beforeEach(() => {
  body = '{"screens":[]}'
  root = mkdtempSync(join(tmpdir(), 'uxwoz-backup-'))
  mkdirSync(join(root, 'src/scripts'), { recursive: true })
  mkdirSync(join(root, 'backups'))
  copyFileSync(resolve(import.meta.dir, '../scripts/backup.sh'), join(root, 'src/scripts/backup.sh'))
  for (const f of [...OLD, ...KEPT]) writeFileSync(join(root, 'backups', f), 'x')
})
/** Runs the script with these further lines in .env.local; its own environment says nothing. */
async function run(more = '') {
  writeFileSync(join(root, '.env.local'), `UXWOZ_BACKUP_URL=${host.url}\nUXWOZ_BACKUP_OWNER=sesame\n${more}`)
  const p = Bun.spawn(['bash', join(root, 'src/scripts/backup.sh')], { env: { HOME: root, UXWOZ_BACKUP_SSH: join(root, 'ssh') }, stdout: 'pipe', stderr: 'pipe' })
  const [out, code] = await Promise.all([new Response(p.stdout).text(), p.exited])
  return { out, code, files: readdirSync(join(root, 'backups')) }
}

test('without the line in .env.local it saves, says what it would delete, and deletes nothing', async () => {
  const r = await run()
  expect(r.code).toBe(0)
  expect(r.out).toContain('backup saved')
  for (const f of OLD) expect(r.out).toMatch(new RegExp(`would delete .*${f}`))
  expect(r.out.match(/would delete/g)).toHaveLength(OLD.length)
  expect(r.files).toEqual(expect.arrayContaining([...OLD, ...KEPT]))
  expect(r.files).toHaveLength(OLD.length + KEPT.length + 1)
})

test('with UXWOZ_BACKUP_DELETE_OLD=1 only its own copies older than 53 days by their name go', async () => {
  const r = await run('UXWOZ_BACKUP_DELETE_OLD=1\n')
  expect(r.code).toBe(0)
  for (const f of OLD) expect(r.files).not.toContain(f)
  expect(r.files).toEqual(expect.arrayContaining(KEPT))
  expect(r.files).toHaveLength(KEPT.length + 1)
})

test('a failed backup still lets old copies go while a newer one remains', async () => {
  body = 'down'
  const r = await run('UXWOZ_BACKUP_DELETE_OLD=1\n')
  expect(r.code).toBe(1)
  expect(r.files.sort()).toEqual([...KEPT].sort())
})

test('a failed backup with no newer copy deletes nothing: the old ones are all there is', async () => {
  body = 'down'
  rmSync(join(root, 'backups', KEPT[0]!))
  const r = await run('UXWOZ_BACKUP_DELETE_OLD=1\n')
  expect(r.code).toBe(1)
  expect(r.files.sort()).toEqual([...OLD, ...KEPT.slice(1)].sort())
})

/** A stand-in for ssh: the database's server, whose pg_dump prints `dump` and whose pg_restore reads it back or not. */
function fakeDb(dump: string, readsBack = true) {
  writeFileSync(join(root, 'ssh'), `#!/bin/bash\ncase "\${@: -1}" in pg_dump*) printf '%s' '${dump}';; pg_restore*) cat > /dev/null; exit ${readsBack ? 0 : 1};; psql*) printf '%s' "\${@: -1}" > "$HOME/psql";; esac\n`)
  chmodSync(join(root, 'ssh'), 0o755)
}
const DB = 'UXWOZ_BACKUP_UMAMI=db-1\n'

test("Umami's database is saved beside the app's copy, and its own old copies go", async () => {
  fakeDb('PGDMP-counts')
  writeFileSync(join(root, 'backups', `umami-${dayAgo(54)}-1000.dump`), 'x')
  const r = await run(`${DB}UXWOZ_BACKUP_DELETE_OLD=1\n`)
  expect(r.code).toBe(0)
  expect(r.files.filter(f => f.startsWith('umami-'))).toEqual([expect.stringContaining(`umami-${dayAgo(0)}-`)])
  expect(r.files.filter(f => f.startsWith(`screen-cache-${dayAgo(0)}-`))).toHaveLength(1)
  expect(readFileSync(join(root, 'psql'), 'utf8')).toContain("delete from website_event where created_at < now() - interval '2 years'")
})

test("a copy of Umami's database that is cut or cannot be read back is not kept, and the app's copy still is", async () => {
  for (const [dump, readsBack] of [['down', true], ['PGDMP-cut', false]] as const) {
    fakeDb(dump, readsBack)
    const r = await run(DB)
    expect(r.code).toBe(1)
    expect(r.out).toContain('backup saved')
    expect(r.files.filter(f => f.startsWith('umami-'))).toEqual([])
    expect(existsSync(join(root, 'psql'))).toBe(false)
  }
})

test("the app's backup failing does not stop Umami's", async () => {
  body = 'down'
  fakeDb('PGDMP-counts')
  const r = await run(DB)
  expect(r.code).toBe(1)
  expect(r.files.filter(f => f.startsWith('umami-'))).toHaveLength(1)
})
