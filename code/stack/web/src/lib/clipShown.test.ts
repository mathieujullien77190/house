import type { EventRow } from '@/types'
import { CLIP_WAIT_SECONDS } from '@/components/CameraCard/constants'
import { CLAUDE_WAIT_SECONDS, isClipShown, shownClips } from './clipShown'

const NOW = 10_000
const event = (extra: Partial<EventRow> = {}): EventRow =>
  ({ id: 'e', camera: 'salon-de-jardin', label: 'motion', started_at: NOW - 100, ended_at: NOW - 60, saved: false, clip: '/clips/e.mp4', ...extra }) as EventRow

describe('isClipShown', () => {
  it('pas encore regardé par Claude : caché', () => {
    expect(isClipShown(event(), NOW)).toBe(false)
    expect(isClipShown(event({ checked: false, labelled: true, label: 'eyes' }), NOW)).toBe(false)
  })
  it('regardé, repéré ou sauvegardé : montré', () => {
    expect(isClipShown(event({ checked: true }), NOW)).toBe(true)
    expect(isClipShown(event({ claude: { kind: 'animal', note: 'chat', model: 'sonnet', at: 1, decision: null } }), NOW)).toBe(true)
    expect(isClipShown(event({ saved: true }), NOW)).toBe(true)
  })
  it('caméra des perruches : toujours montré, même en cours', () => {
    expect(isClipShown(event({ camera: 'voliere-interieur', ended_at: null }), NOW)).toBe(true)
  })
  it('caméra de la volière extérieure : comme les autres, caché tant que Claude ne l’a pas regardée', () => {
    expect(isClipShown(event({ camera: 'voliere-exterieur' }), NOW)).toBe(false)
    expect(isClipShown(event({ camera: 'voliere-exterieur', checked: true }), NOW)).toBe(true)
  })
  it('feuillage : caché comme les autres tant que Claude ne l’a pas regardé', () => {
    expect(isClipShown(event({ label: 'foliage', labelled: true }), NOW)).toBe(false)
    expect(isClipShown(event({ label: 'foliage', labelled: true, checked: true }), NOW)).toBe(true)
  })
  it('pluie : jamais montrée si Claude n’y a rien repéré, sauf sauvegardée ; la caméra des perruches la montre', () => {
    expect(isClipShown(event({ label: 'rain', labelled: true, checked: true }), NOW)).toBe(false)
    expect(isClipShown(event({ label: 'rain', ended_at: NOW - CLAUDE_WAIT_SECONDS }), NOW)).toBe(false)
    expect(isClipShown(event({ label: 'rain', claude: { kind: 'person', note: 'vu', model: 'sonnet', at: 1, decision: null } }), NOW)).toBe(true)
    expect(isClipShown(event({ label: 'rain', saved: true }), NOW)).toBe(true)
    expect(isClipShown(event({ label: 'rain', camera: 'voliere-interieur' }), NOW)).toBe(true)
  })
  it('fini depuis plus de CLIP_WAIT_SECONDS sans clip : jamais montré, même sauvegardé ou sur les perruches', () => {
    const late = { clip: null, ended_at: NOW - CLIP_WAIT_SECONDS - 1 }
    expect(isClipShown(event({ ...late, checked: true }), NOW)).toBe(false)
    expect(isClipShown(event({ ...late, camera: 'voliere-interieur' }), NOW)).toBe(false)
    expect(isClipShown(event({ clip: null, ended_at: NOW - CLIP_WAIT_SECONDS, checked: true }), NOW)).toBe(true)
    expect(isClipShown(event({ clip: null, ended_at: null, camera: 'voliere-interieur' }), NOW)).toBe(true)
  })
  it('en cours : caché', () => {
    expect(isClipShown(event({ ended_at: null }), NOW)).toBe(false)
  })
  it('fini depuis plus de CLAUDE_WAIT_SECONDS (ancien clip, scan en panne) : montré', () => {
    expect(isClipShown(event({ ended_at: NOW - CLAUDE_WAIT_SECONDS }), NOW)).toBe(true)
    expect(isClipShown(event({ ended_at: NOW - CLAUDE_WAIT_SECONDS + 1 }), NOW)).toBe(false)
  })
})

describe('shownClips', () => {
  it('garde l’ordre ; la même liste quand rien n’est caché', () => {
    const all = [event({ id: 'a', checked: true }), event({ id: 'b' }), event({ id: 'c', saved: true })]
    expect(shownClips(all, NOW).map((row) => row.id)).toEqual(['a', 'c'])
    const kept = [all[0], all[2]]
    expect(shownClips(kept, NOW)).toBe(kept)
  })
})
