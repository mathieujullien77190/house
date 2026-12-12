/** Le texte d'un QR code de connexion WiFi (format `WIFI:`) ; les caractères `\ ; , : "` y sont échappés. */
export const wifiQrValue = (ssid: string, password: string): string => {
  const escape = (value: string) => value.replace(/[\\;,:"]/g, '\\$&')
  return `WIFI:T:WPA;S:${escape(ssid)};P:${escape(password)};;`
}
