// La copie sur Telegram des messages de la maison (alertes des caméras, départs et retours), par le bot de l'utilisateur.
// Envoi seul : rien n'est lu ni commandé depuis Telegram. L'adresse de l'API contient le jeton : elle n'est jamais journalisée.

export interface TelegramTarget {
  token: string
  chatId: string
}

const TIMEOUT_MS = 10_000

/** Le message du chat en texte simple : sans le gras ni les liens internes à la WebApp (`house:`). */
export const plainText = (text: string): string =>
  text
    .replace(/\[[^\]]*\]\(house:[^)]*\)/g, '')
    .replace(/\*\*/g, '')
    .trim()

/** Envoie sans attendre ; un échec est seulement journalisé (le message reste dans le chat). */
export const createTelegramSender =
  ({ token, chatId }: TelegramTarget, log: (message: string) => void = console.error, send: typeof fetch = fetch) =>
  async (text: string): Promise<void> => {
    try {
      const response = await send(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: plainText(text) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!response.ok) log(`telegram : envoi refusé (${response.status})`)
    } catch {
      log('telegram : envoi impossible')
    }
  }
