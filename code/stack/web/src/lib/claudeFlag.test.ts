import type { EventRow } from '@/types'
import { claudeKindOf, isClaudeFlagged } from './claudeFlag'

const event = (claude: EventRow['claude']): EventRow => ({ id: 'e', camera: 'c', claude }) as EventRow

describe('isClaudeFlagged', () => {
  it('repéré par Claude : pas encore jugé, gardé ou jeté, il reste rouge', () => {
    const seen = { kind: 'person', note: 'facteur', model: 'sonnet', at: 1 } as const
    expect(isClaudeFlagged(event({ ...seen, decision: null }))).toBe(true)
    expect(isClaudeFlagged(event({ ...seen, decision: 'keep' }))).toBe(true)
    expect(isClaudeFlagged(event({ ...seen, decision: 'drop' }))).toBe(true)
  })
  it('pas repéré : ni champ, ni null', () => {
    expect(isClaudeFlagged(event(undefined))).toBe(false)
    expect(isClaudeFlagged(event(null))).toBe(false)
  })
})

describe('claudeKindOf', () => {
  it('la catégorie du clip repéré, null sinon', () => {
    expect(claudeKindOf(event({ kind: 'cat', note: 'chat roux', model: 'sonnet', at: 1, decision: 'drop' }))).toBe('cat')
    expect(claudeKindOf(event(undefined))).toBe(null)
    expect(claudeKindOf(event(null))).toBe(null)
  })
})
