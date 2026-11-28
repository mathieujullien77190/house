/** Le mode démo : la construction pour GitHub Pages (`VITE_DEMO=1`). Un build normal ne le sait pas, rien de la démo ne s'y exécute. */
export const isDemo = (): boolean => String(import.meta.env.VITE_DEMO) === '1'

/** Le dépôt du projet, lié depuis le bandeau de la démo. */
export const DEMO_REPO_URL = 'https://github.com/mathieujullien77190/house'
