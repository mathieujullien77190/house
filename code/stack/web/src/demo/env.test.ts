import { DEMO_REPO_URL, isDemo } from './env'

describe('env : le mode démo', () => {
  afterEach(() => vi.unstubAllEnvs())
  it('éteint par défaut, allumé par VITE_DEMO=1', () => {
    expect(isDemo()).toBe(false)
    vi.stubEnv('VITE_DEMO', '1')
    expect(isDemo()).toBe(true)
    vi.stubEnv('VITE_DEMO', '0')
    expect(isDemo()).toBe(false)
  })
  it('le dépôt est celui du projet', () => {
    expect(DEMO_REPO_URL).toBe('https://github.com/mathieujullien77190/house')
  })
})
