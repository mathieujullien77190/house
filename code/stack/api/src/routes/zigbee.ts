// zigbee : les détecteurs d'ouverture. GET /zigbee : {online, pairing, openings} ; POST /zigbee/pair {id} associe le prochain capteur à l'emplacement,
// DELETE /zigbee/pair referme le réseau. Sans MQTT_URL, 503.
import { Router, json } from 'express'
import type { ZigbeeService } from '../services/zigbeeService.ts'

export const zigbeeRouter = (zigbee: ZigbeeService | null): Router => {
  const router = Router()
  router.use('/zigbee', (_req, res, next) => {
    if (!zigbee) return void res.status(503).json({ error: 'zigbee not configured' })
    next()
  })
  router.get('/zigbee', (_req, res) => {
    res.json(zigbee?.get())
  })
  router.post('/zigbee/pair', json(), (req, res) => {
    const id = (req.body as { id?: unknown } | undefined)?.id
    if (typeof id !== 'string' || !zigbee?.pair(id)) return void res.status(400).json({ error: 'unknown or already paired opening' })
    res.json(zigbee.get())
  })
  router.delete('/zigbee/pair', (_req, res) => {
    zigbee?.cancel()
    res.json(zigbee?.get())
  })
  return router
}
