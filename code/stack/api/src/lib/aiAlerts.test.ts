// Tests des alertes du chat IA : node --test (npm test).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alertOf, clipOfId, isCatNote } from './aiAlerts.ts'

test('un chat se reconnaît à sa note', () => {
  for (const note of ['chat roux', 'Deux chats', 'une chatte', 'chatons dans la cour']) assert.equal(isCatNote(note), true, note)
  for (const note of ['renard', 'chatouille', 'achat', '']) assert.equal(isCatNote(note), false, note)
})

test('l’instant et la caméra tirés de l’identifiant du clip', () => {
  assert.deepEqual(clipOfId('1796114472.615-potager'), { at: 1796114472, camera: 'potager' })
  assert.deepEqual(clipOfId('1796114472-voliere-exterieur'), { at: 1796114472, camera: 'voliere-exterieur' })
  for (const id of ['potager', '1796114472.615', 'x-potager', '1796114472.615-Potager']) assert.equal(clipOfId(id), null, id)
})

test('le message d’alerte : personne, animal, pas de chat', () => {
  const at = Date.UTC(2026, 10, 30, 21, 5) / 1000
  assert.equal(
    alertOf(`${at}.2-potager`, 'animal', ' renard '),
    `🚨 **🐾 Animal · potager · 22:05** : renard. [Voir le clip](house:clip/potager/${at}.2-potager?at=${at})`,
  )
  assert.equal(alertOf(`${at}-portail`, 'person', '', 'UTC'), `🚨 **👤 Personne · portail · 21:05** : une personne. [Voir le clip](house:clip/portail/${at}-portail?at=${at})`)
  assert.match(alertOf(`${at}-portail`, 'animal', '  ') ?? '', /: un animal\./)
  // une personne n'est jamais prise pour un chat
  assert.match(alertOf(`${at}-portail`, 'person', 'un homme et son chat') ?? '', /Personne/)
  assert.equal(alertOf(`${at}-portail`, 'animal', 'chat noir'), null)
  assert.equal(alertOf('inattendu', 'person', 'x'), null)
})
