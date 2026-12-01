import type { EventRow } from '@/types'
import { isClaudeFlagged } from './claudeFlag'

const event = (claude: EventRow['claude']): EventRow => ({ id: 'e', camera: 'c', claude }) as EventRow

describe('isClaudeFlagged', () => {
  it('repéré par Claude et pas jeté : gardé ou pas encore jugé', () => {
    const seen = { kind: 'person', note: 'facteur', model: 'sonnet', at: 1 } as const
    expect(isClaudeFlagged(event({ ...seen, decision: null }))).toBe(true)
    expect(isClaudeFlagged(event({ ...seen, decision: 'keep' }))).toBe(true)
    expect(isClaudeFlagged(event({ ...seen, decision: 'drop' }))).toBe(false)
  })
  it('pas repéré : ni champ, ni null', () => {
    expect(isClaudeFlagged(event(undefined))).toBe(false)
    expect(isClaudeFlagged(event(null))).toBe(false)
  })
})
