// La base SQLite de House Sync (events.db) : ses tables, les colonnes ajoutées après coup, le déclencheur d'orientation et la migration
// unique des orientations. House Sync écrit toutes les observations ; House API la lit et n'y écrit que pour une action de l'utilisateur.
import type { DatabaseSync } from 'node:sqlite'
import { backfillSnapshotCodes } from './snapshotCodes.ts'

// `upright` : une caméra tournée dans ses propres réglages (Reolink) : son flux est déjà en portrait, l'image n'est pas tournée par les pages.
export const ORIENTATIONS = ['landscape', 'portrait', 'upright']
export type Orientation = 'landscape' | 'portrait' | 'upright'
export const DEFAULT_ORIENTATION: Orientation = 'landscape'

/** Ajoute une colonne à une table qui existe déjà (les bases créées avant elle ne l'ont pas). */
export const addColumn = (db: DatabaseSync, table: string, column: string, type: string): void => {
  if (!(db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((existing) => existing.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`)
  }
}

/** Retire une colonne qui n'est plus lue (les bases d'avant l'ont encore) ; sans effet si elle n'y est pas. */
export const dropColumn = (db: DatabaseSync, table: string, column: string): void => {
  if ((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((existing) => existing.name === column)) {
    db.exec(`ALTER TABLE ${table} DROP COLUMN ${column}`)
  }
}

const ORIENTATION_MIGRATION_KEY = 'orientation_migrated'

/** Crée les tables et les colonnes qui manquent, puis fait (une fois) la migration des orientations. `now` : l'heure en millisecondes. */
export const initDatabase = (db: DatabaseSync, dataDir: string, now: () => number): void => {
  db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    camera TEXT NOT NULL,
    label TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    clip_path TEXT,
    clip_started_at INTEGER,
    clip_web_path TEXT
  );
  CREATE TABLE IF NOT EXISTS last_images (
    camera TEXT PRIMARY KEY,
    url TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS live_streams (
    camera TEXT PRIMARY KEY,
    url TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS snapshots (
    camera TEXT NOT NULL,
    taken_at INTEGER NOT NULL,
    path TEXT NOT NULL,
    PRIMARY KEY (camera, taken_at)
  );
  CREATE TABLE IF NOT EXISTS settings (
    camera TEXT PRIMARY KEY,
    clips_enabled INTEGER NOT NULL DEFAULT 1,
    clips_mode TEXT,
    live_fps INTEGER,
    light_fps INTEGER
  );
  -- Fusion des clips qui se recouvrent (retirée le 1er déc 2026, remise le 2 déc 2026) : une ligne par clip absorbé ; lue par House API (catégorie du survivant), effacée par le ménage de la durée de garde.
  CREATE TABLE IF NOT EXISTS merges (
    absorbed_id TEXT PRIMARY KEY,
    kept_id TEXT NOT NULL,
    camera TEXT NOT NULL,
    absorbed_started_at INTEGER NOT NULL,
    absorbed_ended_at INTEGER,
    merged_at INTEGER NOT NULL
  );
  -- Le journal des analyses de Claude (2 déc 2026) : une ligne par clip regardé par le scan (recopié par scanLog.ts), jamais effacé par le ménage.
  CREATE TABLE IF NOT EXISTS claude_scans (
    clip_id TEXT PRIMARY KEY,
    camera TEXT NOT NULL,
    scanned_at INTEGER NOT NULL,
    clip_started_at INTEGER,
    result TEXT NOT NULL,
    kind TEXT,
    note TEXT,
    model TEXT
  );
`)
  // Les réglages de la sauvegarde, par caméra (réglés depuis la page) : garder ou non les clips (le rythme des images est le même pour toutes les caméras, `SNAPSHOT_INTERVAL_SECONDS`).
  // Les bases créées avant le mode « la nuit » ont `clips_enabled` seul.
  // Plus de réglage « une image toutes les N secondes » ni de « clip sur la caméra liée » (1er déc 2026) : leurs colonnes sont retirées des bases d'avant (2 déc 2026).
  dropColumn(db, 'settings', 'snapshot_seconds')
  dropColumn(db, 'settings', 'link_mode')
  addColumn(db, 'settings', 'clips_mode', 'TEXT')
  addColumn(db, 'settings', 'live_fps', 'INTEGER')
  addColumn(db, 'settings', 'light_fps', 'INTEGER')
  // La cadence des directs sur un écran de moins de 1024 px (téléphone), réglée à part de celle du PC.
  for (const column of ['live_fps_mobile', 'light_fps_mobile', 'motion_sensitivity', 'motion_min_seconds']) addColumn(db, 'settings', column, 'INTEGER')
  // L'orientation de la caméra (voir plus bas) : la colonne doit exister avant que la requête des réglages soit préparée.
  addColumn(db, 'settings', 'orientation', 'TEXT')
  // Le mode pluie de la caméra (off ou on) : allumé, quand la météo annonce de la pluie, pas de clips (la détection est coupée) et une image toutes les 5 s.
  addColumn(db, 'settings', 'rain_mode', 'TEXT')
  // Le niveau de pluie qui s'applique vraiment à la caméra (off, rain, heavy) : le mode pluie et la météo ; écrit par House Sync, lu par l'API pour le symbole.
  addColumn(db, 'settings', 'rain_now', 'TEXT')
  // Le mode vent de la caméra (off ou on) : allumé, quand le vent dépasse le seuil, il agit comme le mode pluie (pas de clips, une image toutes les 5 s) ; le niveau `wind` se range dans `rain_now`.
  addColumn(db, 'settings', 'wind_mode', 'TEXT')
  // Le mode brouillard de la caméra (off ou on) : allumé, le brouillard de la météo, la nuit seulement, agit comme le mode pluie ; le niveau `fog` se range dans `rain_now`.
  // Une fois, à la création de la colonne : les caméras dont le mode pluie est allumé (il suivait aussi le brouillard) le reçoivent allumé.
  if (!(db.prepare('PRAGMA table_info(settings)').all() as { name: string }[]).some((existing) => existing.name === 'fog_mode')) {
    addColumn(db, 'settings', 'fog_mode', 'TEXT')
    db.prepare("UPDATE settings SET fog_mode = 'on' WHERE rain_mode IN ('on', 'auto', 'rain', 'heavy')").run()
  }
  // La recherche des yeux est-elle en route sur la caméra (réglage allumé et nuit) ? Écrit par House Sync, lu par l'API pour l'œil du direct.
  addColumn(db, 'settings', 'eyes_now', 'INTEGER')
  // La détection de mouvement est-elle en route sur la caméra (ce que House Sync a envoyé à l'enregistreur : clips gardés maintenant, ni pluie, ni brouillard, ni vent) ? Lu par l'API pour le symbole du direct.
  addColumn(db, 'settings', 'motion_now', 'INTEGER')
  // Le réglage de la caméra : chercher les yeux qui brillent la nuit (off ou on, éteint par défaut).
  addColumn(db, 'settings', 'eyes_mode', 'TEXT')
  // La durée de garde des clips, des images et des événements de la caméra (jours) et les images par seconde de sa page invité : sans valeur, celle de `app_settings` (réglage d'avant, par défaut 15 jours et 2 images/s).
  addColumn(db, 'settings', 'retention_days', 'INTEGER')
  addColumn(db, 'settings', 'guest_fps', 'INTEGER')
  // Le feuillage : à partir de ce nombre de zones (sur assez d'images), un mouvement est étiqueté « feuillage » (vert dans la frise) ; 0 ou vide : jamais.
  addColumn(db, 'settings', 'foliage_zones', 'INTEGER')
  // La pluie : à partir de ce nombre de contours allongés à la verticale (d'au moins `streak_height` % de la hauteur de l'image), un mouvement est étiqueté « pluie » (bleu dans la frise) ; 0 ou vide : jamais.
  addColumn(db, 'settings', 'streak_zones', 'INTEGER')
  addColumn(db, 'settings', 'streak_height', 'INTEGER')
  // Les bases créées avant cette colonne la reçoivent ici (le début réel du clip, pour caler la lecture sur la frise).
  addColumn(db, 'events', 'clip_started_at', 'INTEGER')
  // Idem pour la copie légère du clip (H.264, 720p), à côté de l'original (H.265, 4K).
  addColumn(db, 'events', 'clip_web_path', 'TEXT')
  // Idem pour le son du clip (AAC, à part de la vidéo), pour les caméras à son.
  addColumn(db, 'events', 'clip_audio_path', 'TEXT')
  addColumn(db, 'events', 'clip_shapes_path', 'TEXT')
  // L'instant où l'enregistreur a calculé l'étiquette (pluie, feuillage) : null pour les événements d'avant (1er déc 2026) et tant qu'il ne l'a pas fait.
  addColumn(db, 'events', 'labelled_at', 'INTEGER')

  // L'orientation de la caméra : « paysage » (le direct tel que la caméra le donne) ou « portrait » (caméra posée de côté : l'image est tournée d'un quart de tour horaire pour être droite). Elle se règle
  // par caméra dans la page (colonne `settings.orientation`, paysage par défaut) et chaque événement garde celle qu'avait sa caméra quand il a commencé (colonne `events.orientation`, posée par le
  // déclencheur ci-dessous) : un clip pris avant que la caméra soit tournée reste en paysage.
  addColumn(db, 'settings', 'orientation', 'TEXT')
  addColumn(db, 'events', 'orientation', 'TEXT')
  db.exec(`
  CREATE TRIGGER IF NOT EXISTS events_orientation AFTER INSERT ON events WHEN NEW.orientation IS NULL
  BEGIN
    UPDATE events SET orientation = COALESCE((SELECT orientation FROM settings WHERE camera = NEW.camera), '${DEFAULT_ORIENTATION}') WHERE id = NEW.id;
  END;
  CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`)
  // Une fois : les événements d'avant (leur colonne est vide) sont étiquetés. La voliere-exterieur a été posée de côté le 8 novembre 2026 à 11 h (heure de Paris, 10 h UTC) : ses événements d'avant sont
  // en paysage, ceux d'après en portrait ; tout le reste est en paysage. Une copie de la base est faite avant (VACUUM INTO : un fichier complet et cohérent).
  if (!db.prepare('SELECT 1 FROM app_settings WHERE key = ?').get(ORIENTATION_MIGRATION_KEY)) {
    const turnedAt = Date.UTC(2026, 10, 8, 10, 0, 0) / 1000
    const backup = `${dataDir}/events.db.pre-orientation-${new Date(now()).toISOString().replace(/[:.]/g, '-')}`
    db.exec(`VACUUM INTO '${backup}'`)
    db.prepare("UPDATE events SET orientation = CASE WHEN camera = 'voliere-exterieur' AND started_at >= ? THEN 'portrait' ELSE 'landscape' END WHERE orientation IS NULL").run(turnedAt)
    db.prepare("UPDATE settings SET orientation = 'portrait' WHERE camera = 'voliere-exterieur'").run()
    db.prepare("UPDATE settings SET orientation = 'landscape' WHERE orientation IS NULL").run()
    db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?)').run(ORIENTATION_MIGRATION_KEY, new Date(now()).toISOString())
    console.log(`Orientation : événements étiquetés (copie de la base : ${backup})`)
  }
  // L'identifiant permanent des images gardées (voir `snapshotCodes.ts`) : la colonne, son index unique, puis (sans effet une fois faite) le code des images qui n'en ont pas encore.
  addColumn(db, 'snapshots', 'code', 'TEXT')
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS snapshots_code ON snapshots (code)')
  const coded = backfillSnapshotCodes(db)
  if (coded > 0) console.log(`Images : ${coded} codes attribués`)
}
