import { TABS } from '@/components/App/constants'
import type { AiState } from '@/types'
import type { AiBlock, AiInline, AiItem, AiTarget } from './types'

const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/
const ID = /^[\w.-]{1,128}$/

/** L'instant `?at=` d'un lien (secondes depuis 1970), s'il est valable. */
const atOf = (query: string): number | undefined => {
  const at = Number(new URLSearchParams(query).get('at'))
  return Number.isFinite(at) && at > 0 ? at : undefined
}

/** Où mène un lien d'une réponse de Claude ; null pour un lien inconnu ou mal formé (montré comme du texte).
 * Un clip sans `?at=` : l'instant est le début de son identifiant (`1796114472.615-potager`). */
export const targetOf = (href: string): AiTarget | null => {
  if (/^https?:\/\//.test(href)) return { kind: 'web', href }
  const match = /^house:([a-z]+)\/([^?#]*)(?:\?([^#]*))?$/.exec(href)
  if (!match) return null
  const [, kind, path, query = ''] = match
  const parts = path.split('/')
  if (kind === 'tab') {
    const tab = TABS.find((entry) => entry.id === parts[0])
    return tab && parts.length === 1 ? { kind: 'tab', tab: tab.id } : null
  }
  if (kind === 'clip' && parts.length === 2 && NAME.test(parts[0]) && ID.test(parts[1])) return { kind: 'clip', camera: parts[0], id: parts[1], at: atOf(query) ?? atOf(`at=${parts[1].split(/[.-]/)[0]}`) }
  if (kind === 'camera' && parts.length === 1 && NAME.test(parts[0])) return { kind: 'camera', camera: parts[0], at: atOf(query) }
  return null
}

/** Le gras (`**…**`) et le code (`` `…` ``) d'une ligne. */
export const inlineOf = (text: string): AiInline[] => {
  const parts: AiInline[] = []
  const pattern = /(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  for (const match of text.matchAll(pattern)) {
    const index = match.index
    if (index > last) parts.push({ kind: 'text', text: text.slice(last, index) })
    const token = match[0]
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)
    if (link) parts.push({ kind: 'link', text: link[1], target: targetOf(link[2]) })
    else parts.push(token.startsWith('**') ? { kind: 'bold', text: token.slice(2, -2) } : { kind: 'code', text: token.slice(1, -1) })
    last = index + token.length
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) })
  return parts
}

const LIST = /^\s*(?:[-*•]|\d+[.)])\s+/
const HEADING = /^#{1,6}\s+/

/** Le Markdown simple des réponses de Claude : blocs de code, titres, listes, paragraphes (le reste reste du texte). */
export const blocksOf = (text: string): AiBlock[] => {
  const blocks: AiBlock[] = []
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  let paragraph: string[] = []
  let list: string[] = []
  const flush = () => {
    if (paragraph.length > 0) blocks.push({ kind: 'paragraph', text: paragraph.join('\n') })
    if (list.length > 0) blocks.push({ kind: 'list', items: list })
    paragraph = []
    list = []
  }
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.trimStart().startsWith('```')) {
      flush()
      const code: string[] = []
      index += 1
      while (index < lines.length && !lines[index].trimStart().startsWith('```')) {
        code.push(lines[index])
        index += 1
      }
      blocks.push({ kind: 'code', text: code.join('\n') })
    } else if (HEADING.test(line)) {
      flush()
      blocks.push({ kind: 'heading', text: line.replace(HEADING, '') })
    } else if (LIST.test(line)) {
      if (paragraph.length > 0) {
        blocks.push({ kind: 'paragraph', text: paragraph.join('\n') })
        paragraph = []
      }
      list.push(line.replace(LIST, ''))
    } else if (line.trim() === '') {
      flush()
    } else if (list.length > 0 && /^\s+/.test(line)) {
      list[list.length - 1] += ` ${line.trim()}`
    } else {
      if (list.length > 0) flush()
      paragraph.push(line)
    }
  }
  flush()
  return blocks
}

/** « 1 min 05 s » ou « 42 s ». */
export const elapsedText = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(total / 60)
  return minutes > 0 ? `${minutes} min ${String(total % 60).padStart(2, '0')} s` : `${total} s`
}

/** L'heure d'un message : « 14:05 », ou « 1 déc. 14:05 » s'il n'est pas d'aujourd'hui. */
export const timeText = (at: number, now: number = Date.now()): string => {
  const date = new Date(at * 1000)
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === new Date(now).toDateString() ? time : `${date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ${time}`
}

/** Messages et récaps dans l'ordre du temps (un récap à l'heure où Claude l'a écrit). */
export const itemsOf = (state: AiState | null): AiItem[] =>
  state === null
    ? []
    : [
        ...state.messages.map((message): AiItem => ({ kind: 'message', at: message.at, message })),
        ...(state.recaps ?? []).map((recap): AiItem => ({ kind: 'recap', at: recap.at, recap })),
      ].sort((a, b) => a.at - b.at)

const dayText = (at: number, withMonth: boolean): string =>
  new Date(at * 1000).toLocaleDateString('fr-FR', withMonth ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'long', day: 'numeric' })

/** « 🌙 Nuit du lundi 30 novembre au mardi 1 décembre », « ☀️ Journée du mardi 1 décembre » : la période du récap (heure locale). */
export const recapDateText = (recap: { kind: 'night' | 'day'; from: number; to: number }): string => {
  if (recap.kind === 'day') return `☀️ Journée du ${dayText(recap.from, true)}`
  const sameMonth = new Date(recap.from * 1000).getMonth() === new Date(recap.to * 1000).getMonth()
  return `🌙 Nuit du ${dayText(recap.from, !sameMonth)} au ${dayText(recap.to, true)}`
}
