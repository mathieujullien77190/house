// Contrôle du réseau de la maison : appareils vus par la Freebox, listes d'adresses (House Sync, doc), `.env` du mini PC.
// Lecture seule. Lancé par le skill `verif-maison` : node .claude/skills/verif-maison/check.mjs
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const read = (path) => readFileSync(`${root}${path}`, 'utf8')
const MINI = 'mathieu@192.168.1.139'
const STACK = '~/house/code/phase0'

/** Appareils présents sur le réseau mais qui ne sont pas des appareils de la maison (téléphones, portables de passage) : par nom. */
const GUESTS = [/iphone/i, /pixel/i, /huawei/i, /^s25/i, /^DSIN-/i]

const ssh = (command, input) => execFileSync('ssh', [MINI, command], { input, encoding: 'utf8', timeout: 120000 })

const inApi = `
const https = require('node:https')
const get = (path) => new Promise((resolve, reject) => {
  https.get('https://127.0.0.1:8080' + path, { headers: { 'X-House-Key': process.env.API_KEY }, rejectUnauthorized: false }, (res) => {
    let body = ''
    res.on('data', (c) => (body += c))
    res.on('end', () => (res.statusCode === 200 ? resolve(JSON.parse(body)) : reject(new Error(path + ' : ' + res.statusCode))))
  }).on('error', reject)
})
Promise.all([get('/box'), get('/box/known')]).then(([box, known]) => console.log(JSON.stringify({ devices: box.devices, known })))
`

const { devices, known } = JSON.parse(ssh(`cd ${STACK} && docker compose exec -T api node -`, inApi))
const env = ssh(`cd ${STACK} && grep -E "^[A-Z0-9_]*(_IP|_HOST|_URL)=" .env || true`)

const ipsOf = (text) => [...new Set(text.match(/192\.168\.1\.\d{1,3}/g) ?? [])]
const constants = read('code/stack/sync/web/src/components/App/constants.ts')
const sync = ipsOf(constants.slice(constants.indexOf('ADDRESS_ROWS'))).filter((ip) => !ip.endsWith('.0'))
const docPage = read('docs/1-vue-ensemble/reseau/README.md')
const doc = ipsOf(docPage.slice(docPage.indexOf('## Les adresses')))
const byIp = new Map(devices.filter((d) => d.ip).map((d) => [d.ip, d]))
const knownMacs = new Set(JSON.stringify(known).toLowerCase().match(/([0-9a-f]{2}:){5}[0-9a-f]{2}/g) ?? [])
const isGuest = (d) => GUESTS.some((pattern) => pattern.test(d.name))
const label = (ip) => `${ip} (${byIp.get(ip)?.name ?? 'inconnu de la box'})`

let problems = 0
const report = (title, lines) => {
  problems += lines.length
  console.log(`\n## ${title} : ${lines.length === 0 ? 'OK' : lines.length}`)
  for (const line of lines) console.log(`- ${line}`)
}

const home = devices.filter((d) => d.active && d.ip && !isGuest(d))
console.log(`${devices.length} appareils connus de la box, ${home.length} de la maison en ligne, ${sync.length} adresses dans House Sync, ${doc.length} dans la doc.`)

report('En ligne mais absent de House Sync', home.filter((d) => !sync.includes(d.ip)).map((d) => `${d.ip} ${d.name} ${d.mac ?? ''}`))
report('En ligne mais absent de la doc réseau', home.filter((d) => !doc.includes(d.ip)).map((d) => `${d.ip} ${d.name}`))
report('En ligne mais pas déclaré appareil de la maison (Box)', home.filter((d) => d.mac && !knownMacs.has(d.mac.toLowerCase()) && !d.static).map((d) => `${d.ip} ${d.name} ${d.mac}`))
report('Dans House Sync mais hors ligne ou inconnu', sync.filter((ip) => !ip.endsWith('.0') && !ip.endsWith('.254') && !byIp.get(ip)?.active).map(label))
report('Listes différentes (House Sync / doc)', [...sync.filter((ip) => !doc.includes(ip)).map((ip) => `${label(ip)} : House Sync seulement`), ...doc.filter((ip) => !sync.includes(ip)).map((ip) => `${label(ip)} : doc seulement`)])
report('Adresse du .env sans appareil en ligne', env.split('\n').filter(Boolean).flatMap((line) => ipsOf(line).filter((ip) => !byIp.get(ip)?.active).map((ip) => `${line.split('=')[0]} = ${ip}`)))

// Chaque appareil de la maison a son composant dans la bibliothèque 3D (`@house/objects`) et la vue 3D l'appelle. Par nom d'appareil de la box.
const MODELS = [
  [/^switch/, ['poeSwitch']],
  [/^pc-mini/, ['miniPc']],
  [/^pc-fixe/, ['pcTower', 'monitor']],
  [/^pc-portable/, ['laptop', 'coffeeTable']],
  [/^core-m6/i, ['smartphone']],
  [/^chromecast/, ['chromecast']],
  [/freebox player/i, ['tvPlayer']],
  [/^freebox/i, ['freebox']],
  [/^repeteur/, ['wifiExtender']],
  [/^pont-hue/, ['hueBridge']],
  [/^google-home/, ['googleMini']],
  [/^camera-salon/, ['espCamera']],
  [/^(voliere|pommier|salon-de-jardin|potager|garage|portail)/, ['reolink', 'reolinkCamera']],
  [/^clim-/, ['acUnit']],
  [/^prise-/, ['smartPlug']],
  [/^(esp32|volet-clim)/, ['espBoard']],
]
const sources = (dir) =>
  readdirSync(`${root}${dir}`, { recursive: true })
    .filter((file) => /\.ts$/.test(file) && !/\.test\./.test(file))
    .map((file) => read(`${dir}/${String(file).replaceAll('\\', '/')}`))
    .join('\n')
const builders = sources('code/stack/objects/src/builders')
const scene = sources('code/stack/web/src/components/House3D')
const exists = (name) => new RegExp(`export const ${name}\\b`).test(builders)
const drawn = (name) => new RegExp(`\\b${name}\\(`).test(scene)
// Les appareils connus de la maison, même hors ligne.
const owned = devices.filter((d) => d.ip && !isGuest(d) && (sync.includes(d.ip) || d.active))
const modelOf = (d) => MODELS.find(([pattern]) => pattern.test(d.name))?.[1]
report('Appareil sans composant 3D connu', owned.filter((d) => !modelOf(d)).map((d) => `${d.ip} ${d.name}`))
report('Composant absent de la bibliothèque 3D', [...new Set(owned.flatMap((d) => (modelOf(d) && !modelOf(d).some(exists) ? [`${d.name} : ${modelOf(d).join(' / ')}`] : [])))])
report('Composant jamais dessiné dans la vue 3D', [...new Set(owned.flatMap((d) => (modelOf(d) && !modelOf(d).some(drawn) ? [`${d.name} : ${modelOf(d).join(' / ')}`] : [])))])

console.log(`\nTotal : ${problems} point(s) à regarder.`)
