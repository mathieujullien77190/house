// Les ressources de House API lues par plusieurs composants à la fois, une lecture partagée chacune (`lib/sharedPoll.ts`).
import { fetchAc, fetchBox, fetchCast, fetchDesk, fetchEvents, fetchFridge, fetchLights, fetchLive, fetchPlug, fetchPower, fetchSensors, fetchShutters, fetchSpotlights, fetchZigbee } from '@/lib/api'
import { createSharedPoll } from '@/lib/sharedPoll'

/** `/events` : les 200 derniers événements (la page chaque seconde, la vue 3D). */
export const eventsPoll = createSharedPoll((apiKey) => fetchEvents(apiKey))
/** `/direct` : les caméras et leur mode pluie ou vent (la vue 3D). */
export const livePoll = createSharedPoll((apiKey) => fetchLive(apiKey))
/** `/poe` : l'alimentation des caméras (vignettes, carte, repères, vue 3D). */
export const powerPoll = createSharedPoll((apiKey) => fetchPower(apiKey))
/** `/hue` : les pièces et lampes du pont (lampe d'une caméra, vue 3D). */
export const lightsPoll = createSharedPoll((apiKey) => fetchLights(apiKey))
/** `/cast` : la caméra diffusée sur la télé (bouton de la page d'une caméra). */
export const castPoll = createSharedPoll((apiKey) => fetchCast(apiKey))
/** `/spotlights` : le projecteur des caméras (rond sur leur vidéo). */
export const spotlightsPoll = createSharedPoll((apiKey) => fetchSpotlights(apiKey))
/** `/hue/sensors` : les détecteurs (températures). */
export const sensorsPoll = createSharedPoll((apiKey) => fetchSensors(apiKey))
/** `/desk` : la prise du bureau (PC fixe, écrans). */
export const deskPoll = createSharedPoll((apiKey) => fetchDesk(apiKey))
/** `/fridge` : la prise du frigo. */
export const fridgePoll = createSharedPoll((apiKey) => fetchFridge(apiKey))

/** `/plug` : la prise connectée. */
export const plugPoll = createSharedPoll((apiKey) => fetchPlug(apiKey))
/** `/ac` : les climatisations (onglet Clim, vue 3D, température de la barre). */
export const acPoll = createSharedPoll((apiKey) => fetchAc(apiKey))
/** `/shutters` : les volets (onglet Volet, vue 3D). */
export const shuttersPoll = createSharedPoll((apiKey) => fetchShutters(apiKey))
/** `/box` : la Freebox et le signal WiFi de ses appareils (vue 3D ; l'onglet Box a sa lecture, `useBox`). */
export const boxPoll = createSharedPoll((apiKey) => fetchBox(apiKey))
/** `/zigbee` : les détecteurs d’ouverture. */
export const zigbeePoll = createSharedPoll((apiKey) => fetchZigbee(apiKey))
