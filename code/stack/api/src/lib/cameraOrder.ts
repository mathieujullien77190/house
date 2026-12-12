// L'ordre des caméras partout où l'API les liste : celui de leur arrivée. Une caméra qui n'est pas dans la liste vient après, par ordre alphabétique.
// **Copie assumée de `sync/src/cameraOrder.ts`** (l'API ne dépend pas de House Sync) : si l'un change, changer l'autre.

/** Les caméras connues, dans l'ordre où elles sont arrivées (potager, pommier-inverse, pommier et portail sont prévues : pas encore branchées ; la caméra `salon` est une carte ESP32 sans enregistreur : `sync/src/feederCamera.ts`). */
export const CAMERA_ORDER = ['voliere-interieur', 'voliere-exterieur', 'salon-de-jardin', 'voliere-toit', 'potager', 'pommier-inverse', 'pommier', 'portail', 'salon']

/** La clause SQL qui range une colonne de caméras dans cet ordre (à mettre après `ORDER BY`). */
export const cameraOrderSql = (column = 'camera'): string =>
  `CASE ${column} ${CAMERA_ORDER.map((camera, index) => `WHEN '${camera}' THEN ${index}`).join(' ')} ELSE ${CAMERA_ORDER.length} END, ${column}`
