// Tests du rattrapage de la fusion des anciens clips : node --test (npm test).
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { DEFAULT_RETRO, retroMerge, type RetroDeps, type RetroOptions } from './retroMerge.ts'

const NOW = Date.UTC(2026, 11, 2, 12, 0, 0) / 1000
const BASE = NOW - 20 * 3600

interface Fixture {
  dir: string
  db: DatabaseSync
  logs: string[]
  deps: RetroDeps
  options: RetroOptions
  concats: { inputs: { path: string; inpoint: number }[]; output: string }[]
}

/** Une base et un dossier de sauvegarde ; ffmpeg est simulé : un « clip » est un texte, sa durée est donnée par `durations`. */
const fixture = (durations: Record<string, number> = {}): Fixture => {
  const dir = mkdtempSync(`${tmpdir()}/retro-`)
  const db = new DatabaseSync(':memory:')
  db.exec(`
    CREATE TABLE events (id TEXT PRIMARY KEY, camera TEXT, label TEXT, started_at INTEGER, ended_at INTEGER, clip_path TEXT, clip_started_at INTEGER, clip_web_path TEXT, clip_audio_path TEXT, clip_shapes_path TEXT);
    CREATE TABLE merges (absorbed_id TEXT PRIMARY KEY, kept_id TEXT NOT NULL, camera TEXT NOT NULL, absorbed_started_at INTEGER, absorbed_ended_at INTEGER, merged_at INTEGER NOT NULL);
    CREATE TABLE house_state (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL);
  `)
  mkdirSync(`${dir}/clips/cam`, { recursive: true })
  const logs: string[] = []
  const concats: Fixture['concats'] = []
  const deps: RetroDeps = {
    concat: async (inputs, output) => {
      concats.push({ inputs, output })
      if (output.includes('boom')) throw new Error('ffmpeg a rendu 1')
      writeFileSync(output, inputs.map((input) => `${readFileSync(input.path, 'utf8')}@${input.inpoint}`).join('+'))
    },
    webCopy: async (input, output) => {
      if (readFileSync(input, 'utf8').includes('web-boom')) throw new Error('web raté')
      writeFileSync(output, `web(${readFileSync(input, 'utf8')})`)
    },
    duration: async (path) => durations[path.split('/').at(-1) ?? ''] ?? 20,
    now: () => NOW,
    log: (message) => logs.push(message),
  }
  return { dir, db, logs, deps, concats, options: { ...DEFAULT_RETRO, dir, before: NOW - 7 * 3600 } }
}

interface ClipSpec {
  id: string
  start: number
  end: number
  label?: string
  camera?: string
  audio?: boolean
  shapes?: [number, string][]
  clipStart?: number | null
  file?: boolean
  text?: string
}

const addClip = ({ dir, db }: Fixture, spec: ClipSpec) => {
  const camera = spec.camera ?? 'cam'
  mkdirSync(`${dir}/clips/${camera}`, { recursive: true })
  const stem = `clips/${camera}/${spec.id}`
  if (spec.file !== false) writeFileSync(`${dir}/${stem}.mp4`, spec.text ?? spec.id)
  writeFileSync(`${dir}/${stem}.h264.mp4`, `web-${spec.id}`)
  if (spec.audio) writeFileSync(`${dir}/${stem}.aac`, `son-${spec.id}`)
  if (spec.shapes) writeFileSync(`${dir}/${stem}.shapes.json`, JSON.stringify({ type: 'motion', frames: spec.shapes.map(([time, name]) => [time, [[[0, 0, name]]], ['motion']]) }))
  db.prepare('INSERT INTO events VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    spec.id,
    camera,
    spec.label ?? 'motion',
    spec.start,
    spec.end,
    `${stem}.mp4`,
    spec.clipStart === undefined ? spec.start - 5 : spec.clipStart,
    `${stem}.h264.mp4`,
    spec.audio ? `${stem}.aac` : null,
    spec.shapes ? `${stem}.shapes.json` : null,
  )
}

const ids = (db: DatabaseSync) => (db.prepare('SELECT id FROM events ORDER BY id').all() as { id: string }[]).map((row) => row.id)
const moved = (dir: string, name: string) => `${dir}/manual/merged-originals/20261202/cam/${name}`

test('deux clips qui se recouvrent : un survivant, le chevauchement rogné, les originaux déplacés (jamais supprimés), l’absorbé noté dans merges', async () => {
  const f = fixture({ 'a.mp4': 30, 'b.mp4': 30 })
  addClip(f, { id: 'a', start: BASE + 10, end: BASE + 30, audio: true, shapes: [[6, 'a1'], [20, 'a2']] })
  addClip(f, { id: 'b', start: BASE + 40, end: BASE + 60, audio: true, shapes: [[2, 'b0'], [12, 'b1']] })
  // a couvre [BASE+5, BASE+35], b commence en BASE+35 : pas de chevauchement mais les clips se suivent (marges) ; b ne perd rien.
  const report = await retroMerge(f.db, f.options, f.deps)
  assert.deepEqual(report, { groups: 1, absorbed: 1, failed: 0 })
  assert.deepEqual(ids(f.db), ['a'])
  const survivor = f.db.prepare('SELECT * FROM events WHERE id = ?').get('a') as Record<string, unknown>
  assert.equal(survivor.ended_at, BASE + 60)
  assert.equal(survivor.clip_started_at, BASE + 5)
  assert.equal(survivor.clip_web_path, 'clips/cam/a.h264.mp4')
  assert.equal(survivor.clip_audio_path, 'clips/cam/a.aac')
  assert.equal(survivor.clip_shapes_path, 'clips/cam/a.shapes.json')
  assert.equal(readFileSync(`${f.dir}/clips/cam/a.mp4`, 'utf8'), 'a@0+b@0')
  assert.equal(readFileSync(`${f.dir}/clips/cam/a.h264.mp4`, 'utf8'), 'web(a@0+b@0)')
  assert.equal(readFileSync(`${f.dir}/clips/cam/a.aac`, 'utf8'), 'son-a@0+son-b@0')
  const shapes = JSON.parse(readFileSync(`${f.dir}/clips/cam/a.shapes.json`, 'utf8')) as { type: string; frames: [number, unknown, unknown][] }
  assert.deepEqual(shapes.frames.map(([time]) => time), [6, 20, 32, 42], 'les images de b sont décalées de 30 s (début de b − début de a)')
  assert.equal(shapes.type, 'motion')
  // Les originaux sont déplacés, rien n'est supprimé.
  for (const name of ['a.mp4', 'a.h264.mp4', 'a.aac', 'a.shapes.json', 'b.mp4', 'b.h264.mp4', 'b.aac', 'b.shapes.json']) assert.equal(existsSync(moved(f.dir, name)), true, name)
  assert.equal(readFileSync(moved(f.dir, 'a.mp4'), 'utf8'), 'a')
  assert.equal(existsSync(`${f.dir}/clips/cam/b.mp4`), false)
  assert.deepEqual(f.db.prepare('SELECT absorbed_id, kept_id, camera, absorbed_started_at, absorbed_ended_at FROM merges').all().map((row) => ({ ...row })), [
    { absorbed_id: 'b', kept_id: 'a', camera: 'cam', absorbed_started_at: BASE + 40, absorbed_ended_at: BASE + 60 },
  ])
  assert.equal(f.logs.length, 2)
})

test('le chevauchement n’est pas répété : le clip suivant commence là où le précédent finit ; un clip entièrement couvert n’ajoute rien', async () => {
  const f = fixture({ 'a.mp4': 40, 'b.mp4': 30, 'c.mp4': 5 })
  addClip(f, { id: 'a', start: BASE + 10, end: BASE + 40 })
  // b commence 20 s avant la fin de a (BASE + 5 + 40 = BASE + 45 ; b : BASE + 25) : 20 s de trop.
  addClip(f, { id: 'b', start: BASE + 30, end: BASE + 50, clipStart: BASE + 25 })
  // c est dans le temps déjà couvert (BASE + 45 à 55 couvert par b jusqu'à BASE + 55).
  addClip(f, { id: 'c', start: BASE + 50, end: BASE + 52, clipStart: BASE + 48 })
  const report = await retroMerge(f.db, f.options, f.deps)
  assert.deepEqual(report, { groups: 1, absorbed: 2, failed: 0 })
  assert.deepEqual(f.concats[0].inputs.map((input) => [input.path.split('/').at(-1), input.inpoint]), [['a.mp4', 0], ['b.mp4', 20]])
  assert.equal(readFileSync(`${f.dir}/clips/cam/a.mp4`, 'utf8'), 'a@0+b@20')
  // Sans son ni contours chez eux : rien n'est inventé.
  const survivor = f.db.prepare('SELECT clip_audio_path, clip_shapes_path FROM events WHERE id = ?').get('a') as Record<string, unknown>
  assert.deepEqual({ ...survivor }, { clip_audio_path: null, clip_shapes_path: null })
  assert.equal(existsSync(`${f.dir}/clips/cam/a.aac`), false)
  assert.equal(existsSync(moved(f.dir, 'c.mp4')), true)
})

test('le son n’est gardé que si tous les clips en ont ; les contours de ceux qui en ont', async () => {
  const f = fixture()
  addClip(f, { id: 'a', start: BASE + 10, end: BASE + 20, audio: true })
  addClip(f, { id: 'b', start: BASE + 25, end: BASE + 35, shapes: [[6, 'b']] })
  await retroMerge(f.db, f.options, f.deps)
  const survivor = f.db.prepare('SELECT clip_audio_path, clip_shapes_path FROM events WHERE id = ?').get('a') as Record<string, unknown>
  assert.deepEqual({ ...survivor }, { clip_audio_path: null, clip_shapes_path: 'clips/cam/a.shapes.json' })
  assert.equal(existsSync(moved(f.dir, 'a.aac')), true, 'l’ancien son du survivant est gardé dans les originaux')
  assert.equal(existsSync(`${f.dir}/clips/cam/a.aac`), false)
  const shapes = JSON.parse(readFileSync(`${f.dir}/clips/cam/a.shapes.json`, 'utf8')) as { frames: [number][] }
  assert.deepEqual(shapes.frames.map(([time]) => time), [21])
  // Un contour sans types est gardé tel quel.
  const g = fixture()
  addClip(g, { id: 'a', start: BASE + 10, end: BASE + 20, shapes: [[1, 'a']] })
  addClip(g, { id: 'b', start: BASE + 25, end: BASE + 35 })
  writeFileSync(`${g.dir}/clips/cam/a.shapes.json`, JSON.stringify({ frames: [[1, [[[0, 0]]]]] }))
  await retroMerge(g.db, g.options, g.deps)
  assert.deepEqual((JSON.parse(readFileSync(`${g.dir}/clips/cam/a.shapes.json`, 'utf8')) as { frames: unknown[] }).frames, [[1, [[[0, 0]]]]])
})

test('--dry-run liste les groupes et ne touche à rien', async () => {
  const f = fixture()
  addClip(f, { id: 'a', start: BASE + 10, end: BASE + 20 })
  addClip(f, { id: 'b', start: BASE + 25, end: BASE + 35 })
  const report = await retroMerge(f.db, { ...f.options, dryRun: true }, f.deps)
  assert.deepEqual(report, { groups: 1, absorbed: 0, failed: 0 })
  assert.deepEqual(ids(f.db), ['a', 'b'])
  assert.equal(f.concats.length, 0)
  assert.equal(existsSync(`${f.dir}/manual`), false)
  assert.match(f.logs[0], /cam : 2 clips fusionnés en a .*: a, b/)
})

test('un groupe qui contient un clip sauvegardé n’est pas fusionné, un clip violet l’est (le survivant devient violet), ni une autre caméra, une chaîne trop longue est coupée', async () => {
  const f = fixture()
  addClip(f, { id: 's1', start: BASE + 10, end: BASE + 20 })
  addClip(f, { id: 's2', start: BASE + 25, end: BASE + 35 })
  addClip(f, { id: 'y1', start: BASE + 1000, end: BASE + 1010 })
  addClip(f, { id: 'y2', start: BASE + 1015, end: BASE + 1025, label: 'eyes' })
  addClip(f, { id: 'o1', start: BASE + 2000, end: BASE + 2010, camera: 'autre' })
  addClip(f, { id: 'o2', start: BASE + 2015, end: BASE + 2025 })
  // Une chaîne de 30 clips de 20 s, un toutes les 30 s : au plus 10 min chacune.
  for (let index = 0; index < 30; index += 1) addClip(f, { id: `c${String(index).padStart(2, '0')}`, start: BASE + 5000 + index * 30, end: BASE + 5020 + index * 30 })
  f.db.prepare("INSERT INTO house_state VALUES ('saved-clips', ?, 0)").run(JSON.stringify({ ids: ['s2'] }))
  const report = await retroMerge(f.db, f.options, f.deps)
  assert.equal(report.groups, 3)
  assert.equal(report.failed, 0)
  assert.deepEqual(ids(f.db).filter((id) => id.startsWith('y')), ['y1'])
  assert.equal((f.db.prepare('SELECT label FROM events WHERE id = ?').get('y1') as { label: string }).label, 'eyes')
  for (const id of ['s1', 's2', 'y1', 'o1', 'o2']) assert.ok(ids(f.db).includes(id), id)
  assert.equal(ids(f.db).filter((id) => id.startsWith('c')).length, 2)
})

test('seulement les anciens clips (avant `before`), finis depuis assez longtemps, de la caméra demandée, avec leur fichier', async () => {
  const f = fixture()
  addClip(f, { id: 'a', start: BASE + 10, end: BASE + 20 })
  addClip(f, { id: 'b', start: BASE + 25, end: BASE + 35, file: false })
  addClip(f, { id: 'c', start: BASE + 25, end: BASE + 35, clipStart: null })
  addClip(f, { id: 'recent', start: NOW - 3600, end: NOW - 3590 })
  addClip(f, { id: 'recent2', start: NOW - 3580, end: NOW - 3570 })
  addClip(f, { id: '../louche', start: BASE + 25, end: BASE + 35 })
  f.db.exec("INSERT INTO events (id, camera, started_at, ended_at) VALUES ('sans-clip', 'cam', 5, 6)")
  assert.deepEqual(await retroMerge(f.db, f.options, f.deps), { groups: 0, absorbed: 0, failed: 0 })
  const other = fixture()
  addClip(other, { id: 'a', start: BASE + 10, end: BASE + 20 })
  addClip(other, { id: 'b', start: BASE + 25, end: BASE + 35 })
  assert.equal((await retroMerge(other.db, { ...other.options, camera: 'ailleurs' }, other.deps)).groups, 0)
  assert.equal((await retroMerge(other.db, { ...other.options, camera: 'cam' }, other.deps)).groups, 1)
  const late = fixture()
  addClip(late, { id: 'a', start: NOW - 900, end: NOW - 890 })
  addClip(late, { id: 'b', start: NOW - 885, end: NOW - 875 })
  assert.equal((await retroMerge(late.db, { ...late.options, before: NOW }, late.deps)).groups, 0, 'finis depuis moins de 30 min')
  assert.equal((await retroMerge(late.db, { ...late.options, before: NOW, delaySeconds: 60 }, late.deps)).groups, 1)
})

test('la liste des clips sauvegardés illisible : rien n’est fusionné', async () => {
  const f = fixture()
  addClip(f, { id: 'a', start: BASE + 10, end: BASE + 20 })
  addClip(f, { id: 'b', start: BASE + 25, end: BASE + 35 })
  f.db.prepare("INSERT INTO house_state VALUES ('saved-clips', ?, 0)").run('{pas du json')
  assert.deepEqual(await retroMerge(f.db, f.options, f.deps), { groups: 0, absorbed: 0, failed: 0 })
  f.db.prepare("UPDATE house_state SET value = ? WHERE key = 'saved-clips'").run('{"ids": 3}')
  assert.equal((await retroMerge(f.db, f.options, f.deps)).groups, 0)
  assert.match(f.logs[0], /illisible/)
  const noTable = fixture()
  noTable.db.exec('DROP TABLE house_state')
  assert.equal((await retroMerge(noTable.db, noTable.options, noTable.deps)).groups, 0)
})

test('un échec de ffmpeg laisse le groupe tel quel : rien n’est déplacé, aucun fichier temporaire ne reste', async () => {
  const f = fixture()
  addClip(f, { id: 'boom', start: BASE + 10, end: BASE + 20 })
  addClip(f, { id: 'zb', start: BASE + 25, end: BASE + 35 })
  assert.deepEqual(await retroMerge(f.db, f.options, f.deps), { groups: 1, absorbed: 0, failed: 1 })
  assert.deepEqual(ids(f.db), ['boom', 'zb'])
  assert.equal(existsSync(`${f.dir}/clips/cam/zb.mp4`), true)
  assert.equal(existsSync(`${f.dir}/manual`), false)
  // La copie légère qui échoue après l'assemblage : le fichier assemblé est retiré.
  const g = fixture()
  addClip(g, { id: 'a', start: BASE + 10, end: BASE + 20, text: 'web-boom' })
  addClip(g, { id: 'b', start: BASE + 25, end: BASE + 35 })
  assert.equal((await retroMerge(g.db, g.options, g.deps)).failed, 1)
  assert.equal(existsSync(`${g.dir}/clips/cam/a.retro.mp4`), false)
  assert.equal(readFileSync(`${g.dir}/clips/cam/a.mp4`, 'utf8'), 'web-boom')
  assert.match(g.logs.at(-1) ?? '', /web raté/)
  // Une erreur qui n'est pas une Error.
  const h = fixture()
  addClip(h, { id: 'a', start: BASE + 10, end: BASE + 20 })
  addClip(h, { id: 'b', start: BASE + 25, end: BASE + 35 })
  h.deps.duration = async () => Promise.reject('texte')
  assert.equal((await retroMerge(h.db, h.options, h.deps)).failed, 1)
  assert.match(h.logs.at(-1) ?? '', /texte/)
})

test('une erreur de la base annule la fusion de la base (les originaux restent dans leur dossier de secours)', async () => {
  const f = fixture()
  addClip(f, { id: 'a', start: BASE + 10, end: BASE + 20 })
  addClip(f, { id: 'b', start: BASE + 25, end: BASE + 35 })
  f.db.exec("CREATE TRIGGER refuse BEFORE DELETE ON events BEGIN SELECT RAISE(ABORT, 'refusé'); END")
  const report = await retroMerge(f.db, f.options, f.deps)
  assert.equal(report.failed, 1)
  assert.equal(existsSync(moved(f.dir, 'b.mp4')), true)
  assert.deepEqual(ids(f.db), ['a', 'b'])
})
