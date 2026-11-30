import { audioSrc, liveSrc, setLiveSources } from './live'

describe('liveSrc', () => {
  it('construit l’adresse du direct', () => {
    expect(liveSrc('a b')).toBe('/stream?camera=a%20b')
    expect(liveSrc('c', true)).toBe('/stream?camera=c&quality=hd')
    expect(liveSrc('c', false, true)).toBe('/stream?camera=c&screen=mobile')
    expect(liveSrc('c', true, true)).toBe('/stream?camera=c&quality=hd&screen=mobile')
  })
})

describe('audioSrc', () => {
  it('construit l’adresse du son', () => {
    expect(audioSrc('a b')).toBe('/audio?camera=a%20b')
  })
})

describe('setLiveSources : la démo', () => {
  afterEach(() => setLiveSources(null))
  it('remplace les adresses du direct et du son, puis les rend', () => {
    setLiveSources({ live: (camera, hd, mobile) => `live:${camera}:${hd}:${mobile}`, audio: (camera) => `audio:${camera}` })
    expect(liveSrc('a', true, false)).toBe('live:a:true:false')
    expect(liveSrc('a')).toBe('live:a:false:false')
    expect(audioSrc('a')).toBe('audio:a')
    setLiveSources(null)
    expect(liveSrc('a')).toBe('/stream?camera=a')
    expect(audioSrc('a')).toBe('/audio?camera=a')
  })
})
