import { audioSrc, liveSrc, stillSrc } from './live'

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

describe('stillSrc', () => {
  it('construit l’adresse d’une image fixe, qui change avec le numéro', () => {
    expect(stillSrc('a b', 3)).toBe('/frame?camera=a%20b&t=3')
    expect(stillSrc('a b', 4)).not.toBe(stillSrc('a b', 3))
  })
})
