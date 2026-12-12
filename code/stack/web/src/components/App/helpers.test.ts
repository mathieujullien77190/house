import { describe, expect, it } from 'vitest'
import { neighbour } from './helpers'

const cam = (name: string) => ({ name })
const all = [cam('a'), cam('b'), cam('salon'), cam('c')]

describe('neighbour', () => {
  it('rend la caméra suivante', () => expect(neighbour(all, cam('a'), 1, ['salon'])).toBe('b'))
  it('rend la caméra précédente', () => expect(neighbour(all, cam('b'), -1, ['salon'])).toBe('a'))
  it('fait le tour complet dans les deux sens', () => {
    expect(neighbour(all, cam('c'), 1, ['salon'])).toBe('a')
    expect(neighbour(all, cam('a'), -1, ['salon'])).toBe('c')
  })
  it('saute le salon', () => {
    expect(neighbour(all, cam('b'), 1, ['salon'])).toBe('c')
    expect(neighbour(all, cam('c'), -1, ['salon'])).toBe('b')
  })
  it('depuis le salon, rend la voisine non sautée', () => {
    expect(neighbour(all, cam('salon'), 1, ['salon'])).toBe('c')
    expect(neighbour(all, cam('salon'), -1, ['salon'])).toBe('b')
  })
  it('une seule caméra : aucune autre', () => expect(neighbour([cam('a')], cam('a'), 1, ['salon'])).toBeUndefined())
  it('liste vide : aucune', () => expect(neighbour([], cam('a'), 1, ['salon'])).toBeUndefined())
})
