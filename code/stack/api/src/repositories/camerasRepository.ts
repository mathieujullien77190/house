// Les adresses de chaque caméra (direct et dernière image), écrites par House Sync.
import type { Database } from '../db/database.ts'
import { cameraOrderSql } from '../lib/cameraOrder.ts'
import type { CameraRow } from '../types.ts'

/** Une ligne lue : `motion_now` (1 : la détection de mouvement tourne, d'après House Sync) devient le booléen `motion`. */
type LiveStreamRow = Omit<CameraRow, 'motion'> & { motion_now: number }

export const createCamerasRepository = (db: Database) => ({
  // L'orientation, la pluie, la recherche des yeux (1 : en route) et la détection de mouvement viennent des réglages de House Sync (paysage, pas de pluie et pas de détection tant que rien n'est réglé).
  liveStreams: (): CameraRow[] =>
    db
      .all<LiveStreamRow>(
        `SELECT l.camera, l.url, CASE s.orientation WHEN 'portrait' THEN 'portrait' WHEN 'upright' THEN 'upright' ELSE 'landscape' END AS orientation, CASE s.rain_now WHEN 'rain' THEN 'rain' WHEN 'heavy' THEN 'heavy' WHEN 'fog' THEN 'fog' WHEN 'wind' THEN 'wind' ELSE 'off' END AS rain, COALESCE(s.eyes_now, 0) AS eyes, COALESCE(s.motion_now, 0) AS motion_now FROM live_streams l LEFT JOIN settings s ON s.camera = l.camera ORDER BY ${cameraOrderSql('l.camera')}`,
      )
      .map(({ motion_now, ...row }) => ({ ...row, motion: (motion_now === 1 || motion_now === 2) && row.rain === 'off', moving: motion_now === 2 })),
  lastImages: (): CameraRow[] => db.all<CameraRow>(`SELECT camera, url FROM last_images ORDER BY ${cameraOrderSql()}`),
})

export type CamerasRepository = ReturnType<typeof createCamerasRepository>
