import { DEMO_KEY, DEMO_REPO_URL, enterDemo, exitDemo, isDemo, isGithubPages } from './env'

/** Une fausse adresse de page (jsdom ne laisse pas changer l'hôte ni recharger) : l'hôte, la recherche, et les deux façons de naviguer. */
const stubLocation = (hostname: string, search = '') => {
  const nav = { reload: vi.fn(), assign: vi.fn() }
  vi.stubGlobal('location', { hostname, search, href: `https://${hostname}/${search}`, ...nav })
  return nav
}

describe('env : le mode démo, choisi à l’exécution', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  it('éteint par défaut (hôte local, rien de gardé)', () => {
    expect(isGithubPages()).toBe(false)
    expect(isDemo()).toBe(false)
  })
  it('allumé sur un hôte github.io, même sans stockage', () => {
    stubLocation('mathieujullien77190.github.io')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqué')
    })
    expect(isGithubPages()).toBe(true)
    expect(isDemo()).toBe(true)
  })
  it('allumé par le choix gardé « house-demo » = 1, pas par une autre valeur', () => {
    localStorage.setItem(DEMO_KEY, '1')
    expect(isDemo()).toBe(true)
    localStorage.setItem(DEMO_KEY, '0')
    expect(isDemo()).toBe(false)
  })
  it('?demo=1 allume la démo et garde le choix ; une autre valeur, non', () => {
    stubLocation('localhost', '?demo=0')
    expect(isDemo()).toBe(false)
    expect(localStorage.getItem(DEMO_KEY)).toBeNull()
    stubLocation('localhost', '?demo=1')
    expect(isDemo()).toBe(true)
    expect(localStorage.getItem(DEMO_KEY)).toBe('1')
  })
  it('stockage refusé : faux, en lecture comme en écriture', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqué')
    })
    expect(isDemo()).toBe(false)
    vi.restoreAllMocks()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqué')
    })
    stubLocation('localhost', '?demo=1')
    expect(isDemo()).toBe(false)
  })
  it('« Voir la démo » garde le choix et recharge', () => {
    const nav = stubLocation('localhost')
    enterDemo()
    expect(localStorage.getItem(DEMO_KEY)).toBe('1')
    expect(nav.reload).toHaveBeenCalledTimes(1)
  })
  it('« Voir la démo » recharge même si le stockage est refusé', () => {
    const nav = stubLocation('localhost')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqué')
    })
    enterDemo()
    expect(nav.reload).toHaveBeenCalledTimes(1)
  })
  it('« Quitter la démo » oublie le choix et le ?demo=1, puis recharge', () => {
    const nav = stubLocation('localhost', '?demo=1&autre=2')
    localStorage.setItem(DEMO_KEY, '1')
    exitDemo()
    expect(localStorage.getItem(DEMO_KEY)).toBeNull()
    expect(nav.assign).toHaveBeenCalledWith('https://localhost/?autre=2')
  })
  it('« Quitter la démo » recharge même si le stockage est refusé', () => {
    const nav = stubLocation('localhost')
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('bloqué')
    })
    exitDemo()
    expect(nav.assign).toHaveBeenCalledWith('https://localhost/')
  })
  it('le dépôt est celui du projet', () => {
    expect(DEMO_REPO_URL).toBe('https://github.com/mathieujullien77190/house')
  })
})
