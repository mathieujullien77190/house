# BoxPanel – l'onglet Box

La Freebox (`GET /box`, `PUT /box/wifi`, `lib/useBox.ts`). Ce que fait l'API, les variables `FREEBOX_*` et le secret : `../../../../api/src/routes/CLAUDE.md` (« Freebox »).

- `BoxBlock.tsx` est le bloc de l'onglet ; son mode `compact` n'a plus d'appelant. Les appareils du tableau sont ceux de la maison et les baux DHCP statiques ; un invité n'y figure pas.
- **Signal** : `signal` (dBm) et `band` de `GET /box` ; `SignalBars` (`components/SignalBars`, niveaux de `lib/wifiSignal.ts`). Vide pour un appareil câblé ou hors ligne. `signalAccess: 'denied'` (droit manquant de l'application House) : une ligne le dit sous le tableau.
- **Couper le WiFi demande une confirmation** ; l'allumer est direct. La réponse de l'API remplace l'état.
- **WiFi invité** (`GuestWifi`) : nom et mot de passe lus à la demande (`GET /box/guest-wifi`), jamais gardés une fois masqués. Avec eux, un QR code de connexion (`qrcode.react`, format `WIFI:`, `GuestWifi/helpers.ts`) ; sans nom de réseau, pas de QR.
- Jeton absent côté API (`configured: false`) : l'onglet l'écrit. Box muette (`reachable: false`) : message.
- **Appareils invités** (`GuestsBlock.tsx`, `lib/useBoxGuests.ts`) : « Exclure » (direct, sans confirmation) ou « Réadmettre ». Exclure passe par le filtrage MAC **du WiFi** de la box (un appareil câblé n'est pas touché ; droit « Modification des réglages » requis ; box en liste blanche : message d'erreur). « Bloquer les nouveaux appareils » exclut tout appareil non autorisé ; « Réadmettre » autorise (`api/src/services/wifiGuardService.ts`). Règles : `api/src/routes/CLAUDE.md` (« Invités de la box »).
