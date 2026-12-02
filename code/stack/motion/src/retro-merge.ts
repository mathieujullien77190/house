// Le rattrapage de la fusion pour les anciens clips, à lancer à la main (jamais en service, jamais en minuteur) : voir `retroMerge.ts` et `CLAUDE.md` § 4 bis.
//   docker compose run --rm --no-deps --user "$(id -u)" -v "$PWD/data/backup:/backup" motion node src/retro-merge.ts --dry-run
// Options : --dry-run, --camera <nom>, --before <secondes depuis 1970, défaut : il y a 7 h>.
import { spawn } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { buildWebClip } from './clips.ts'
import { DEFAULT_RETRO, retroMerge } from './retroMerge.ts'

const run = (command: string, args: string[]): Promise<string> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'inherit'] })
    let out = ''
    child.stdout.on('data', (chunk: Buffer) => void (out += chunk.toString()))
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${command} a rendu ${code}`))))
  })

const argument = (name: string): string | undefined => {
  const at = process.argv.indexOf(name)
  return at === -1 ? undefined : process.argv[at + 1]
}

const dir = process.env.BACKUP_DIR ?? '/backup'
const db = new DatabaseSync(`${dir}/events.db`)
db.exec('PRAGMA busy_timeout = 10000')
const now = () => Date.now() / 1000
const report = await retroMerge(
  db,
  { ...DEFAULT_RETRO, dir, before: Number(argument('--before') ?? now() - 7 * 3600), camera: argument('--camera') ?? '', dryRun: process.argv.includes('--dry-run') },
  {
    concat: async (inputs, output) => {
      const list = `${output}.txt`
      writeFileSync(list, inputs.map(({ path, inpoint }) => `file '${path}'${inpoint > 0 ? `\ninpoint ${inpoint}` : ''}`).join('\n'))
      try {
        await run('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', output])
      } finally {
        rmSync(list, { force: true })
      }
    },
    webCopy: buildWebClip,
    duration: async (path) => Number((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path])).trim()),
    now,
    log: (message) => console.log(message),
  },
)
console.log(`${report.groups} groupe(s), ${report.absorbed} clip(s) absorbé(s), ${report.failed} raté(s)${process.argv.includes('--dry-run') ? ' (essai : rien n’a été modifié)' : ''}`)
db.close()
