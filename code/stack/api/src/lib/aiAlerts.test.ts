// Tests des alertes du chat IA : node --test (npm test).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alertOf, clipOfId, isBirdNote, isCatNote, isHouseholdClip, kindOfNote } from './aiAlerts.ts'

test('un chat se reconnaît à sa note', () => {
  for (const note of ['chat roux', 'Deux chats', 'une chatte', 'chatons dans la cour']) assert.equal(isCatNote(note), true, note)
  for (const note of ['renard', 'chatouille', 'achat', '']) assert.equal(isCatNote(note), false, note)
})

test('un oiseau se reconnaît à sa note, accents compris', () => {
  for (const note of ['2 merles', 'Pie bavarde', 'oiseau', 'mésange charbonnière', 'étourneaux', 'rouge-gorge']) assert.equal(isBirdNote(note), true, note)
  for (const note of ['renard', 'pied', 'épie', 'chat', '']) assert.equal(isBirdNote(note), false, note)
})

test('la catégorie d’un ancien « animal » d’après sa note', () => {
  assert.equal(kindOfNote('animal', 'chat roux'), 'cat')
  assert.equal(kindOfNote('animal', '2 merles'), 'bird')
  assert.equal(kindOfNote('animal', 'renard'), 'animal')
  assert.equal(kindOfNote('person', 'homme avec un pigeon'), 'person')
  assert.equal(kindOfNote('other', 'chat'), 'other')
  assert.equal(kindOfNote('bird', 'chat'), 'bird')
})

test('l’instant et la caméra tirés de l’identifiant du clip', () => {
  assert.deepEqual(clipOfId('1796114472.615-potager'), { at: 1796114472, camera: 'potager' })
  assert.deepEqual(clipOfId('1796114472-voliere-exterieur'), { at: 1796114472, camera: 'voliere-exterieur' })
  for (const id of ['potager', '1796114472.615', 'x-potager', '1796114472.615-Potager']) assert.equal(clipOfId(id), null, id)
})

test('le message d’alerte : humain, autre animal, autre ; ni chat ni oiseau', () => {
  const at = Date.UTC(2026, 10, 30, 21, 5) / 1000
  assert.equal(
    alertOf(`${at}.2-potager`, 'animal', ' renard '),
    `🚨 **🦊 Autre animal · potager · 30/11/2026 22:05** : renard. [Voir le clip](house:clip/potager/${at}.2-potager?at=${at})`,
  )
  assert.equal(alertOf(`${at}-portail`, 'person', '', 'UTC'), `🚨 **👤 Humain · portail · 30/11/2026 21:05** : une personne. [Voir le clip](house:clip/portail/${at}-portail?at=${at})`)
  assert.match(alertOf(`${at}-portail`, 'animal', '  ') ?? '', /: un animal\./)
  // une personne n'est jamais prise pour un chat
  assert.match(alertOf(`${at}-portail`, 'person', 'un homme et son chat') ?? '', /Humain/)
  assert.match(alertOf(`${at}-portail`, 'other', '') ?? '', /❓ Autre · portail .*: quelque chose d’inhabituel\./)
  assert.equal(alertOf(`${at}-portail`, 'animal', 'chat noir'), null)
  assert.equal(alertOf(`${at}-portail`, 'cat', ''), null)
  assert.equal(alertOf(`${at}-portail`, 'bird', 'pie'), null)
  assert.equal(alertOf(`${at}-portail`, 'animal', '2 merles'), null)
  assert.equal(alertOf('inattendu', 'person', 'x'), null)
})

test('un humain quand on est présent n’est pas signalé ; les autres catégories le sont toujours', () => {
  const id = '1000.5-portail'
  const here = { active: false, since: null }
  assert.equal(isHouseholdClip(id, 'person', [here, here]), true)
  assert.equal(isHouseholdClip(id, 'animal', [here]), false)
  assert.equal(isHouseholdClip(id, 'other', [here]), false)
  // Parti ou en vacances avant le clip (ou depuis une date inconnue) : l’alerte passe ; départ après le clip : tue.
  assert.equal(isHouseholdClip(id, 'person', [{ active: true, since: 1000 }]), false)
  assert.equal(isHouseholdClip(id, 'person', [here, { active: true, since: 900 }]), false)
  assert.equal(isHouseholdClip(id, 'person', [{ active: true, since: null }]), false)
  assert.equal(isHouseholdClip(id, 'person', [{ active: true, since: 1001 }]), true)
  // États inconnus ou identifiant inattendu : rien n’est tu.
  assert.equal(isHouseholdClip(id, 'person', []), false)
  assert.equal(isHouseholdClip('inattendu', 'person', [here]), false)
})
