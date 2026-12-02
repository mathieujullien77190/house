import { cameraSvg, demoSources, photoUrl, svgUrl } from './media'

describe('media : les images fictives', () => {
  it('un direct animé : un SVG au nom de la caméra, 16/9, qui bouge et clignote, avec la mention « image fictive »', () => {
    const svg = cameraSvg('portail', { label: 'EN DIRECT', seed: 0, animated: true })
    expect(svg).toContain('width="640" height="360"')
    expect(svg).toContain('>portail<')
    expect(svg).toContain('EN DIRECT')
    expect(svg).toContain('Démo : image fictive')
    expect(svg).toContain('<animateTransform')
    expect(svg).toContain('<animate attributeName="opacity"')
  })
  it('une image fixe : rien ne bouge, la graine déplace les formes', () => {
    const [one, other] = [cameraSvg('portail', { label: '12:00:00', seed: 1, animated: false }), cameraSvg('portail', { label: '12:00:00', seed: 2, animated: false })]
    expect(one).not.toContain('<animate')
    expect(one).toBe(cameraSvg('portail', { label: '12:00:00', seed: 1, animated: false }))
    expect(one).not.toBe(other)
  })
  it('une caméra tournée dans ses réglages est en portrait, chaque caméra a sa teinte', () => {
    expect(cameraSvg('pommier-inverse', { label: 'x', seed: 0, animated: false })).toContain('width="360" height="640"')
    expect(cameraSvg('voliere-exterieur', { label: 'x', seed: 0, animated: false })).toContain('width="640" height="360"')
    expect(cameraSvg('potager', { label: 'x', seed: 0, animated: false })).not.toBe(cameraSvg('pommier', { label: 'x', seed: 0, animated: false }))
  })
  it('un nom est échappé dans le SVG', () => {
    const svg = cameraSvg('a<b>&"c', { label: '<l>', seed: 0, animated: false })
    expect(svg).toContain('a&lt;b&gt;&amp;&quot;c')
    expect(svg).toContain('&lt;l&gt;')
    expect(svg).not.toContain('<b>')
  })
  it('une adresse `data:` : aucune requête pour la charger', () => {
    expect(svgUrl('<svg/>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E')
  })
})

describe('media : les adresses de la démo', () => {
  afterEach(() => vi.useRealTimers())
  it('le direct est la photo fixe de la caméra, la même à chaque appel, léger ou 4K', () => {
    expect(photoUrl('portail')).toBe('/demo/cameras/portail.jpg')
    expect(demoSources.live('portail', false, false)).toBe('/demo/cameras/portail.jpg')
    expect(demoSources.live('portail', true, true)).toBe('/demo/cameras/portail.jpg')
  })
  it('une caméra inconnue : le repli est l’image fictive animée', () => {
    expect(demoSources.live('ailleurs', false, false)).toMatch(/^data:image\/svg\+xml/)
  })
  it('le son est un silence', () => {
    expect(demoSources.audio('portail')).toMatch(/^data:audio\/wav;base64,/)
  })
})
