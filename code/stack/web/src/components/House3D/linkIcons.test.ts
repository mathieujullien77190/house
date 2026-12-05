import { fakeContext2d, stubCanvasContext } from '@/test/canvas'
import { linkIconOf, type LinkKind } from './linkIcons'

const KINDS: LinkKind[] = ['wifi', 'zigbee', 'rj45', 'servo', 'hdmi']

describe('linkIconOf', () => {
  it('sans contexte 2D (le navigateur ne sait pas dessiner) : une texture vide, gardée', () => {
    stubCanvasContext(null)
    const texture = linkIconOf('hdmi')
    expect(linkIconOf('hdmi')).toBe(texture)
  })
  it('chaque autre type de liaison est dessiné une fois (un disque sombre et son symbole), puis gardé', () => {
    for (const kind of KINDS.filter((candidate) => candidate !== 'hdmi')) {
      const context = fakeContext2d()
      stubCanvasContext(context)
      const texture = linkIconOf(kind)
      expect(context.arc).toHaveBeenCalled()
      expect(context.stroke.mock.calls.length + context.fill.mock.calls.length).toBeGreaterThan(1)
      const again = fakeContext2d()
      stubCanvasContext(again)
      expect(linkIconOf(kind)).toBe(texture)
      expect(again.arc).not.toHaveBeenCalled()
    }
  })
  it('le symbole du HDMI se dessine aussi (une autre icône, un contexte frais)', async () => {
    vi.resetModules()
    const context = fakeContext2d()
    stubCanvasContext(context)
    const fresh = await import('./linkIcons')
    fresh.linkIconOf('hdmi')
    expect(context.stroke).toHaveBeenCalled()
  })
})
