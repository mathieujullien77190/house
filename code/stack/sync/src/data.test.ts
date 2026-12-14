// Tests des filtres de la page de House Sync (tables et clips) : node --test.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import {
  clipCamera,
  clipCameras,
  clipEventId,
  clipFilterParams,
  clipStart,
  filterClips,
  filterParams,
  groupClips,
  listBackup,
  pageParams,
  paginate,
  readDiskSpace,
  readTable,
  summarizeTables,
  sumSize,
  type ClipGroup,
} from './data.ts'

const database = () => {
  const db = new DatabaseSync(':memory:')
  db.exec(`
    CREATE TABLE events (id TEXT PRIMARY KEY, camera TEXT NOT NULL, started_at INTEGER NOT NULL);
    CREATE TABLE last_images (camera TEXT PRIMARY KEY, url TEXT);
    CREATE TABLE live_streams (camera TEXT PRIMARY KEY, url TEXT);
    CREATE TABLE snapshots (camera TEXT NOT NULL, taken_at INTEGER NOT NULL, path TEXT);
    CREATE TABLE hue_events (id INTEGER PRIMARY KEY, happened_at INTEGER NOT NULL, happened_ms INTEGER NOT NULL, name TEXT, resource TEXT);
    CREATE TABLE merges (absorbed_id TEXT, kept_id TEXT, camera TEXT, absorbed_started_at INTEGER, merged_at INTEGER);
    CREATE TABLE claude_scans (clip_id TEXT PRIMARY KEY, camera TEXT NOT NULL, scanned_at INTEGER NOT NULL, clip_started_at INTEGER, result TEXT NOT NULL, kind TEXT, note TEXT, model TEXT);
    CREATE TABLE settings (camera TEXT PRIMARY KEY);
    CREATE TABLE heating_log (id INTEGER PRIMARY KEY, started_at INTEGER NOT NULL, origin TEXT, minutes INTEGER, cost REAL);
    CREATE TABLE shutter_log (id INTEGER PRIMARY KEY, happened_at INTEGER NOT NULL, shutter TEXT, command TEXT);
    CREATE TABLE opening_log (id INTEGER PRIMARY KEY, happened_at INTEGER NOT NULL, opening TEXT, name TEXT, open INTEGER, battery INTEGER, away INTEGER);
    CREATE TABLE temperature_log (taken_at INTEGER PRIMARY KEY, meteo REAL);
    CREATE TABLE feeder_motion (id INTEGER PRIMARY KEY, camera TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER, peak REAL);
    CREATE TABLE box_connections (id INTEGER PRIMARY KEY, happened_at INTEGER NOT NULL, event TEXT, mac TEXT, name TEXT);
    CREATE TABLE camera_energy (camera TEXT NOT NULL, hour TEXT NOT NULL, wh_offpeak REAL, wh_peak REAL, cost REAL, PRIMARY KEY (camera, hour));
    CREATE TABLE lamp_energy (lamp TEXT NOT NULL, hour TEXT NOT NULL, wh_offpeak REAL, wh_peak REAL, cost REAL, PRIMARY KEY (lamp, hour));
    CREATE TABLE machine_energy (device TEXT NOT NULL, hour TEXT NOT NULL, wh_offpeak REAL, wh_peak REAL, cost REAL, PRIMARY KEY (device, hour));
    CREATE TABLE ac_energy (unit TEXT NOT NULL, hour TEXT NOT NULL, wh_offpeak REAL, wh_peak REAL, cost REAL, PRIMARY KEY (unit, hour));
  `)
  const insert = db.prepare('INSERT INTO events (id, camera, started_at) VALUES (?, ?, ?)')
  insert.run('a', 'voliere-interieur', 1000)
  insert.run('b', 'voliere-exterieur', 2000)
  insert.run('c', 'voliere-interieur', 3000)
  const hue = db.prepare('INSERT INTO hue_events (happened_at, happened_ms, name, resource) VALUES (?, ?, ?, ?)')
  hue.run(1000, 1000000, 'Perruche', 'light')
  hue.run(2000, 2000000, 'motion interieur', 'motion')
  hue.run(3000, 3000000, 'Perruche', 'light')
  hue.run(4000, 4000000, 'Interrupteur salon', 'zigbee_connectivity')
  return db
}

test('filterParams : une valeur et une période, le reste est ignoré', () => {
  assert.deepEqual(filterParams(new URLSearchParams('match=Perruche&from=10&to=20')), { match: 'Perruche', from: 10, to: 20 })
  assert.deepEqual(filterParams(new URLSearchParams('match=&from=abc&to=')), { match: undefined, from: undefined, to: undefined })
  assert.equal(filterParams(new URLSearchParams(`match=${'x'.repeat(101)}`)).match, undefined)
})

test('readTable filtre par caméra et par période, et rend les valeurs du filtre', () => {
  const db = database()
  const all = readTable(db, 'events', 0, 20)
  assert.equal(all?.total, 3)
  assert.deepEqual(all?.options, ['voliere-exterieur', 'voliere-interieur'])
  assert.equal(readTable(db, 'events', 0, 20, { match: 'voliere-interieur' })?.total, 2)
  assert.deepEqual(
    readTable(db, 'events', 0, 20, { from: 1500, to: 3000 })?.items.map((row) => row.id),
    ['b'],
  )
  assert.equal(readTable(db, 'events', 0, 20, { match: 'voliere-interieur', from: 2500 })?.total, 1)
  // Le plus récent d'abord, et la pagination suit le filtre.
  assert.deepEqual(
    readTable(db, 'events', 0, 1, { match: 'voliere-interieur' })?.items.map((row) => row.id),
    ['c'],
  )
})

test('hue_events se filtre par nom du matériel et par date', () => {
  const db = database()
  assert.equal(readTable(db, 'hue_events', 0, 20, { match: 'Perruche' })?.total, 2)
  assert.deepEqual(readTable(db, 'hue_events', 0, 20)?.options, ['Perruche', 'motion interieur'])
  assert.equal(readTable(db, 'hue_events', 0, 20, { from: 1500, to: 2500 })?.total, 1)
})

test("une table sans filtre ignore ceux qu'on lui donne ; summarizeTables dit ce que chaque table filtre", () => {
  const db = database()
  assert.equal(readTable(db, 'settings', 0, 20, { match: 'x', from: 1, to: 2 })?.total, 0)
  const tables = Object.fromEntries(summarizeTables(db).map((table) => [table.name, table.filters]))
  assert.deepEqual(tables.events, { match: 'camera', date: true })
  assert.deepEqual(tables.hue_events, { match: 'name', date: true })
  assert.equal(tables.guest_visits, undefined)
  assert.deepEqual(tables.settings, { match: null, date: false })
  assert.deepEqual(tables.feeder_motion, { match: 'camera', date: true })
  assert.deepEqual(tables.opening_log, { match: 'name', date: true })
})

const plain = (sums: Record<string, number> | undefined) => ({ ...sums })

test('sums : minutes de heating_log, sur le filtre ou sur toute la table, vides ailleurs', () => {
  const db = database()
  assert.deepEqual(plain(readTable(db, 'heating_log', 0, 20)?.sums), { minutes: 0 })
  const insert = db.prepare('INSERT INTO heating_log (started_at, origin, minutes, cost) VALUES (?, ?, ?, ?)')
  insert.run(1000, 'auto', 5, 0.25)
  insert.run(2000, 'manuel', 10, 0.5)
  insert.run(3000, 'auto', 15, 0.75)
  assert.deepEqual(plain(readTable(db, 'heating_log', 0, 1)?.sums), { minutes: 30 })
  assert.deepEqual(plain(readTable(db, 'heating_log', 0, 20, { from: 1500, to: 3500 })?.sums), { minutes: 25 })
  assert.deepEqual(plain(readTable(db, 'events', 0, 20)?.sums), {})
  const summary = summarizeTables(db)
  assert.deepEqual(plain(summary.find((table) => table.name === 'heating_log')?.sums), { minutes: 30 })
  assert.deepEqual(plain(summary.find((table) => table.name === 'events')?.sums), {})
  const bare = new DatabaseSync(':memory:')
  bare.exec('CREATE TABLE heating_log (id INTEGER PRIMARY KEY, started_at INTEGER NOT NULL)')
  assert.deepEqual(plain(readTable(bare, 'heating_log', 0, 20)?.sums), {})
})

test('un nom de colonne ne vient jamais de la demande : une valeur piégée reste une valeur', () => {
  const db = database()
  assert.equal(readTable(db, 'events', 0, 20, { match: "x' OR '1'='1" })?.total, 0)
})

const clip = (id: string): ClipGroup => ({ id, original: null, light: null, modifiedMs: 0 })
const CLIPS = [
  clip('clips/voliere-interieur/3000.5-voliere-interieur'),
  clip('clips/voliere-exterieur/2000.1-voliere-exterieur'),
  clip('clips/voliere-interieur/1000.9-voliere-interieur'),
]

test('un clip dit sa caméra, son début et son événement', () => {
  assert.equal(clipStart(CLIPS[0].id), 3000)
  assert.equal(clipEventId(CLIPS[1].id), '2000.1-voliere-exterieur')
  assert.equal(clipStart('clips/x/pas-un-clip'), null)
  // L'ordre d'arrivée des caméras (cameraOrder.ts), pas l'ordre alphabétique.
  assert.deepEqual(clipCameras(CLIPS), ['voliere-interieur', 'voliere-exterieur'])
})

test('filterClips : caméra, période, sauvegardés ou non', () => {
  assert.equal(filterClips(CLIPS, { camera: 'voliere-interieur' }).length, 2)
  assert.equal(filterClips(CLIPS, { from: 1500, to: 3000 }).length, 1)
  const ids = new Set(['2000.1-voliere-exterieur'])
  assert.deepEqual(
    filterClips(CLIPS, { saved: { ids, keep: true } }).map((group) => clipEventId(group.id)),
    ['2000.1-voliere-exterieur'],
  )
  assert.equal(filterClips(CLIPS, { saved: { ids, keep: false } }).length, 2)
  assert.equal(filterClips(CLIPS, { camera: 'voliere-interieur', saved: { ids, keep: true } }).length, 0)
})

test('clipFilterParams : sauvegardés (1), les autres (0), tous (absent) ; une caméra invalide est ignorée', () => {
  assert.equal(clipFilterParams(new URLSearchParams('saved=1')).saved, 'saved')
  assert.equal(clipFilterParams(new URLSearchParams('saved=0')).saved, 'others')
  assert.equal(clipFilterParams(new URLSearchParams()).saved, null)
  assert.equal(clipFilterParams(new URLSearchParams('camera=../etc')).camera, undefined)
  assert.equal(clipFilterParams(new URLSearchParams('camera=voliere-interieur&from=5')).camera, 'voliere-interieur')
})

test('une table inconnue ne se lit pas ; chaque table a son ordre naturel', () => {
  const db = database()
  assert.equal(readTable(db, 'inconnue', 0, 20), null)
  db.exec("INSERT INTO merges (absorbed_id, kept_id, camera, absorbed_started_at, merged_at) VALUES ('x', 'y', 'cam', 5, 7), ('z', 'y', 'cam', 9, 7)")
  assert.deepEqual(readTable(db, 'merges', 0, 20)?.items.map((row) => row.absorbed_id), ['z', 'x'])
  db.exec("INSERT INTO claude_scans (clip_id, camera, scanned_at, result) VALUES ('p', 'cam', 5, 'negative'), ('q', 'cam', 9, 'positive')")
  assert.deepEqual(readTable(db, 'claude_scans', 0, 20)?.items.map((row) => row.clip_id), ['q', 'p'])
  assert.equal(readTable(db, 'claude_scans', 0, 20, { match: 'cam', from: 6, to: 20 })?.total, 1)
  db.exec("INSERT INTO snapshots VALUES ('cam', 5, 'a'), ('cam', 9, 'b')")
  assert.deepEqual(readTable(db, 'snapshots', 0, 20)?.items.map((row) => row.path), ['b', 'a'])
  db.exec("INSERT INTO last_images VALUES ('b', 'u'), ('a', 'u')")
  assert.deepEqual(readTable(db, 'last_images', 0, 20)?.items.map((row) => row.camera), ['a', 'b'])
  // Les caméras connues passent avant, dans leur ordre d'arrivée.
  db.exec("INSERT INTO last_images VALUES ('voliere-toit', 'u'), ('voliere-interieur', 'u')")
  assert.deepEqual(readTable(db, 'last_images', 0, 20)?.items.map((row) => row.camera), ['voliere-interieur', 'voliere-toit', 'a', 'b'])
  // Les journaux à happened_at (sans happened_ms) : le plus récent d’abord, à égalité le dernier écrit.
  db.exec("INSERT INTO box_connections (happened_at, event, mac, name) VALUES (5, 'connect', 'm', 'a'), (9, 'connect', 'm', 'b'), (9, 'disconnect', 'm', 'c')")
  assert.deepEqual(readTable(db, 'box_connections', 0, 20)?.items.map((row) => row.name), ['c', 'b', 'a'])
  // Le journal Hue cache happened_ms et trie par lui.
  assert.deepEqual(readTable(db, 'hue_events', 0, 1)?.items[0]?.happened_at, 4000)
  assert.equal('happened_ms' in (readTable(db, 'hue_events', 0, 1)?.items[0] ?? {}), false)
})

test('clipCamera : la caméra du chemin, ou null', () => {
  assert.equal(clipCamera('clips/voliere-interieur/1-x'), 'voliere-interieur')
  assert.equal(clipCamera('autre'), null)
})

test('listBackup : les fichiers du disque, du plus récent au plus ancien, sans la base ni son journal', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sync-backup-'))
  try {
    mkdirSync(`${dir}/clips/cam`, { recursive: true })
    mkdirSync(`${dir}/snapshots/cam`, { recursive: true })
    writeFileSync(`${dir}/clips/cam/old.mp4`, 'aaaa')
    writeFileSync(`${dir}/clips/cam/new.h264.mp4`, 'bb')
    writeFileSync(`${dir}/snapshots/cam/1.jpg`, 'c')
    writeFileSync(`${dir}/events.db`, 'x')
    writeFileSync(`${dir}/events.db-journal`, 'x')
    writeFileSync(`${dir}/events.db.pre-orientation-2026`, 'x')
    writeFileSync(`${dir}/autre-journal-journal`, 'x')
    utimesSync(`${dir}/clips/cam/old.mp4`, 1000, 1000)
    utimesSync(`${dir}/clips/cam/new.h264.mp4`, 3000, 3000)
    utimesSync(`${dir}/snapshots/cam/1.jpg`, 2000, 2000)
    const files = await listBackup(dir)
    assert.deepEqual(files.map((file) => file.path), ['clips/cam/new.h264.mp4', 'snapshots/cam/1.jpg', 'clips/cam/old.mp4'])
    assert.equal(sumSize(files), 7)
    assert.deepEqual(await listBackup(`${dir}/absent`), [])
    const groups = groupClips(files.filter((file) => file.path.startsWith('clips/')))
    assert.deepEqual(groups.map((group) => group.id), ['clips/cam/new', 'clips/cam/old'])
    assert.equal(groups[0]?.light?.size, 2)
    assert.equal(groups[1]?.original?.size, 4)
    // Les deux versions d'un même clip se réunissent, la plus récente date le groupe.
    writeFileSync(`${dir}/clips/cam/new.mp4`, 'dddd')
    utimesSync(`${dir}/clips/cam/new.mp4`, 500, 500)
    const merged = groupClips((await listBackup(dir)).filter((file) => file.path.startsWith('clips/')))
    assert.equal(merged.length, 2)
    assert.equal(merged[0]?.original?.size, 4)
    assert.equal(merged[0]?.light?.size, 2)
    assert.equal(merged[0]?.modifiedMs, 3_000_000)
    // Les contours (.shapes.json) et le son (.aac) ne sont pas des clips.
    writeFileSync(`${dir}/clips/cam/new.shapes.json`, '[]')
    writeFileSync(`${dir}/clips/cam/new.aac`, 'x')
    assert.equal(groupClips((await listBackup(dir)).filter((file) => file.path.startsWith('clips/'))).length, 2)
    // La place du disque : un dossier réel, puis un dossier absent.
    const space = await readDiskSpace(dir)
    assert.ok(space.total > 0 && space.free >= 0 && space.reserved >= 0)
    assert.deepEqual(await readDiskSpace(`${dir}/absent`), { total: 0, free: 0, reserved: 0 })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('paginate et pageParams : pages bornées', () => {
  assert.deepEqual(paginate([1, 2, 3, 4, 5], 1, 2), { items: [3, 4], total: 5, page: 1, size: 2 })
  assert.deepEqual(pageParams(new URLSearchParams()), { page: 0, size: 20 })
  assert.deepEqual(pageParams(new URLSearchParams('page=3&size=50')), { page: 3, size: 50 })
  assert.deepEqual(pageParams(new URLSearchParams('page=-2&size=1000')), { page: 0, size: 100 })
  assert.deepEqual(pageParams(new URLSearchParams('page=x&size=0')), { page: 0, size: 20 })
})

test('readTable : lamp_energy, l’heure la plus récente d’abord, puis la lampe', () => {
  const db = database()
  const insert = db.prepare('INSERT INTO lamp_energy (lamp, hour, wh_offpeak, wh_peak, cost) VALUES (?, ?, 1, 0, 0.1)')
  insert.run('b', '2026-11-09T01:00:00.000Z')
  insert.run('a', '2026-11-09T01:00:00.000Z')
  insert.run('a', '2026-11-09T02:00:00.000Z')
  assert.deepEqual(
    readTable(db, 'lamp_energy', 0, 20)?.items.map((row) => `${row.hour} ${row.lamp}`),
    ['2026-11-09T02:00:00.000Z a', '2026-11-09T01:00:00.000Z a', '2026-11-09T01:00:00.000Z b'],
  )
})

test('readTable : ac_energy, l’heure la plus récente d’abord, puis l’unité', () => {
  const db = database()
  const insert = db.prepare('INSERT INTO ac_energy (unit, hour, wh_offpeak, wh_peak, cost) VALUES (?, ?, 1, 0, 0.1)')
  insert.run('salon', '2026-12-07T01:00:00.000Z')
  insert.run('chambre-matou', '2026-12-07T01:00:00.000Z')
  insert.run('chambre-matou', '2026-12-07T02:00:00.000Z')
  assert.deepEqual(
    readTable(db, 'ac_energy', 0, 20)?.items.map((row) => `${row.hour} ${row.unit}`),
    ['2026-12-07T02:00:00.000Z chambre-matou', '2026-12-07T01:00:00.000Z chambre-matou', '2026-12-07T01:00:00.000Z salon'],
  )
})

test('readTable : machine_energy, l’heure la plus récente d’abord', () => {
  const db = database()
  const insert = db.prepare('INSERT INTO machine_energy (device, hour, wh_offpeak, wh_peak, cost) VALUES (?, ?, 1, 0, 0.1)')
  insert.run('mini-pc', '2026-11-09T01:00:00.000Z')
  insert.run('mini-pc', '2026-11-09T02:00:00.000Z')
  assert.deepEqual(
    readTable(db, 'machine_energy', 0, 20)?.items.map((row) => `${row.hour} ${row.device}`),
    ['2026-11-09T02:00:00.000Z mini-pc', '2026-11-09T01:00:00.000Z mini-pc'],
  )
})

test('readTable : camera_energy, l’heure la plus récente d’abord', () => {
  const db = database()
  const insert = db.prepare('INSERT INTO camera_energy (camera, hour, wh_offpeak, wh_peak, cost) VALUES (?, ?, 1, 0, 0.1)')
  insert.run('a', '2026-11-09T01:00:00.000Z')
  insert.run('a', '2026-11-09T02:00:00.000Z')
  assert.deepEqual(
    readTable(db, 'camera_energy', 0, 20)?.items.map((row) => row.hour),
    ['2026-11-09T02:00:00.000Z', '2026-11-09T01:00:00.000Z'],
  )
})
