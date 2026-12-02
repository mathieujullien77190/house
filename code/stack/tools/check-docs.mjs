#!/usr/bin/env node
// Contrôle la documentation de `docs/` (racine du dépôt), sans dépendance : node code/stack/tools/check-docs.mjs
//  - chaque lien relatif d'un README (docs/ et README racine) mène à un fichier existant, et son ancre à un intertitre ;
//  - chaque rubrique est dans le sommaire de docs/README.md, chaque page dans le sommaire de sa rubrique ;
//  - les blocs de code (dont les schémas Mermaid) sont fermés, et un schéma commence par `flowchart` ;
//  - aucun reste de l'ancienne syntaxe de l'onglet Documentation (schémas `{{schema:id}}`, liens `#doc/`) : l'onglet lit désormais ces README.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const DOCS = join(ROOT, 'docs')
const errors = []
const fail = (file, message) => errors.push(`${relative(ROOT, file).split(sep).join('/')} : ${message}`)

const readmes = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return readmes(path)
    return name === 'README.md' ? [path] : []
  })

/** Le texte sans les blocs de code (les liens et titres d'un exemple ne comptent pas). */
const withoutCode = (text) => text.replace(/^```[\s\S]*?^```/gm, '')

/** L'ancre GitHub d'un intertitre. */
const slug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-')

const anchors = (file) =>
  [...withoutCode(readFileSync(file, 'utf8')).matchAll(/^#{1,6}\s+(.+)$/gm)].map((match) => slug(match[1]))

const links = (file) => [...withoutCode(readFileSync(file, 'utf8')).matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)].map((match) => match[1])

const files = [join(ROOT, 'README.md'), ...readmes(DOCS)]
const linked = new Set()
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const fences = text.match(/^```/gm) ?? []
  if (fences.length % 2 !== 0) fail(file, 'bloc de code non fermé')
  for (const match of text.matchAll(/^```mermaid\n(.*)/gm)) if (!/^flowchart (LR|TB)$/.test(match[1])) fail(file, `schéma Mermaid inattendu : ${match[1]}`)
  for (const pattern of [/\{\{schema/]) if (pattern.test(text)) fail(file, `reste de l'ancienne documentation : ${pattern}`)
  for (const link of links(file)) {
    if (/^(https?:|mailto:)/.test(link)) continue
    const [path, anchor] = link.split('#')
    const target = path === '' ? file : resolve(dirname(file), decodeURIComponent(path))
    const real = existsSync(target) && statSync(target).isDirectory() ? join(target, 'README.md') : target
    if (!existsSync(real)) {
      fail(file, `lien cassé : ${link}`)
      continue
    }
    linked.add(`${file}>${real}`)
    if (anchor && !anchors(real).includes(anchor)) fail(file, `ancre introuvable : ${link}`)
  }
}

const home = join(DOCS, 'README.md')
for (const rubric of readdirSync(DOCS).filter((name) => statSync(join(DOCS, name)).isDirectory())) {
  const rubricReadme = join(DOCS, rubric, 'README.md')
  if (!existsSync(rubricReadme)) {
    fail(join(DOCS, rubric), 'README.md manquant')
    continue
  }
  if (!linked.has(`${home}>${rubricReadme}`)) fail(home, `rubrique absente du sommaire : ${rubric}`)
  for (const page of readmes(join(DOCS, rubric))) {
    if (page === rubricReadme) continue
    if (!linked.has(`${rubricReadme}>${page}`)) fail(rubricReadme, `page absente du sommaire : ${relative(join(DOCS, rubric), page).split(sep).join('/')}`)
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`docs : ${files.length - 1} README contrôlés, liens et sommaires justes`)
