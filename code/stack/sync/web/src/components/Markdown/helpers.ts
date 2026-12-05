import { slug } from '@/docs/helpers'
import type { Block, Inline, ListItem } from './types'

/** Le premier morceau marqué d'une ligne : code, gras, italique ou lien. */
const INLINE_TOKEN = /(`[^`]+`)|(\*\*.+?\*\*)|(\*[^*\s](?:[^*]*[^*\s])?\*)|(!\[[^\]]*\]\([^)\s]+\))|(\[[^\]]+\]\([^)\s]+\))/
const IMAGE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/

/** Découpe une ligne en morceaux : texte, `code`, **gras**, *italique*, ![image](chemin), [lien](adresse) ; le gras, l'italique et les liens peuvent en contenir d'autres. */
export const parseInline = (text: string): Inline[] => {
  const out: Inline[] = []
  let rest = text
  while (rest.length > 0) {
    const match = INLINE_TOKEN.exec(rest)
    if (!match) {
      out.push({ kind: 'text', text: rest })
      break
    }
    if (match.index > 0) out.push({ kind: 'text', text: rest.slice(0, match.index) })
    const token = match[0]
    if (match[1]) out.push({ kind: 'code', text: token.slice(1, -1) })
    else if (match[2]) out.push({ kind: 'strong', children: parseInline(token.slice(2, -2)) })
    else if (match[3]) out.push({ kind: 'em', children: parseInline(token.slice(1, -1)) })
    else if (match[4]) {
      const [, alt, src] = IMAGE.exec(token) as RegExpExecArray
      out.push({ kind: 'image', alt, src })
    } else {
      const [, label, href] = LINK.exec(token) as RegExpExecArray
      out.push({ kind: 'link', href, children: parseInline(label) })
    }
    rest = rest.slice(match.index + token.length)
  }
  return out
}

const HEADING = /^(#{1,6})\s+(.*)$/
const RULE = /^-{3,}$/
const LIST_ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/
const TABLE_SEPARATOR = /^\|[\s:|-]+\|?$/
const FENCE = /^```(.*)$/

/** Une ligne qui ouvre un autre bloc qu'un paragraphe. */
const startsBlock = (line: string): boolean => HEADING.test(line) || RULE.test(line.trim()) || LIST_ITEM.test(line) || FENCE.test(line) || line.startsWith('|') || line.startsWith('>')

/** Les cellules d'une ligne de tableau `| a | b |` : une barre dans du code ou précédée d'un `\` ne sépare pas. */
export const tableCells = (line: string): Inline[][] => {
  const cells: string[] = ['']
  let inCode = false
  const body = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  for (let i = 0; i < body.length; i += 1) {
    const char = body[i]
    if (char === '`') inCode = !inCode
    if (char === '\\' && body[i + 1] === '|') {
      cells[cells.length - 1] += '|'
      i += 1
    } else if (char === '|' && !inCode) cells.push('')
    else cells[cells.length - 1] += char
  }
  return cells.map((cell) => parseInline(cell.trim()))
}

/** Les lignes d'une liste : un élément par marqueur, un niveau d'imbrication dès 2 espaces, une ligne indentée sans marqueur prolonge l'élément. */
const parseList = (lines: string[]): { ordered: boolean; items: ListItem[] } => {
  const first = LIST_ITEM.exec(lines[0]) as RegExpExecArray
  const ordered = /\d/.test(first[2])
  const items: ListItem[] = []
  const pending: { indent: number; ordered: boolean; text: string }[] = []
  for (const line of lines) {
    const match = LIST_ITEM.exec(line)
    if (match) pending.push({ indent: match[1].length, ordered: /\d/.test(match[2]), text: match[3] })
    else pending[pending.length - 1].text += ` ${line.trim()}`
  }
  for (const entry of pending) {
    const parent = items[items.length - 1]
    if (entry.indent >= 2 && parent) {
      parent.children ??= { ordered: entry.ordered, items: [] }
      parent.children.items.push({ content: parseInline(entry.text) })
    } else {
      items.push({ content: parseInline(entry.text) })
    }
  }
  return { ordered, items }
}

/** Découpe le texte en blocs : titres, paragraphes, listes, code, tableaux, citations et traits. */
export const parseMarkdown = (source: string): Block[] => {
  const lines = source.split(/\r?\n/)
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()
    if (trimmed === '') {
      i += 1
      continue
    }
    const fence = FENCE.exec(trimmed)
    if (fence) {
      const body: string[] = []
      i += 1
      while (i < lines.length && !FENCE.test(lines[i].trim())) {
        body.push(lines[i])
        i += 1
      }
      blocks.push({ kind: 'code', lang: fence[1].trim(), text: body.join('\n') })
      i += 1
      continue
    }
    const heading = HEADING.exec(trimmed)
    if (heading) {
      blocks.push({ kind: 'heading', level: heading[1].length as 1 | 2 | 3 | 4 | 5 | 6, id: slug(heading[2]), content: parseInline(heading[2].trim()) })
      i += 1
      continue
    }
    if (RULE.test(trimmed)) {
      blocks.push({ kind: 'rule' })
      i += 1
      continue
    }
    if (trimmed.startsWith('|')) {
      const rows: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(lines[i])
        i += 1
      }
      const [head, ...body] = rows
      blocks.push({ kind: 'table', head: tableCells(head), rows: body.filter((row) => !TABLE_SEPARATOR.test(row.trim())).map(tableCells) })
      continue
    }
    if (trimmed.startsWith('>')) {
      const paragraphs: string[][] = [[]]
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const text = lines[i].trim().replace(/^>\s?/, '')
        if (text === '') paragraphs.push([])
        else paragraphs[paragraphs.length - 1].push(text)
        i += 1
      }
      blocks.push({ kind: 'quote', paragraphs: paragraphs.filter((p) => p.length > 0).map((p) => parseInline(p.join(' '))) })
      continue
    }
    if (LIST_ITEM.test(line)) {
      const items: string[] = []
      while (i < lines.length && lines[i].trim() !== '' && (LIST_ITEM.test(lines[i]) || /^\s/.test(lines[i]))) {
        items.push(lines[i])
        i += 1
      }
      blocks.push({ kind: 'list', ...parseList(items) })
      continue
    }
    const text: string[] = [trimmed]
    i += 1
    while (i < lines.length && lines[i].trim() !== '' && !startsBlock(lines[i])) {
      text.push(lines[i].trim())
      i += 1
    }
    blocks.push({ kind: 'paragraph', content: parseInline(text.join(' ')) })
  }
  return blocks
}

/** Une adresse web ou de courrier : elle s'ouvre dans un autre onglet. */
export const isExternal = (href: string): boolean => /^(https?:|mailto:)/.test(href)
