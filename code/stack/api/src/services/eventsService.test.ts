import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createClaudeClipsStore } from '../lib/claudeClipsStore.ts'
import { createClaudeEmptyClips } from '../lib/claudeEmptyClips.ts'
import { createClaudeCheckedStore } from '../lib/claudeCheckedStore.ts'
import { createClaudeScanLog } from '../lib/claudeScanLog.ts'
import { createClipEmojisStore } from '../lib/clipEmojisStore.ts'
import { createClipNotesStore } from '../lib/clipNotesStore.ts'
import { createClipReadStore } from '../lib/clipReadStore.ts'
import { createSavedClipsStore } from '../lib/savedClipsStore.ts'
import { createEventsRepository } from '../repositories/eventsRepository.ts'
import { memoryDoc, openFixture, withTempDir } from '../testing/helpers.ts'
import { createEventsService } from './eventsService.ts'

const setup = async (
  work: (
    service: ReturnType<typeof createEventsService>,
    saved: ReturnType<typeof createSavedClipsStore>,
    notes: ReturnType<typeof createClipNotesStore>,
    emojis: ReturnType<typeof createClipEmojisStore>,
    read: ReturnType<typeof createClipReadStore>,
    claude: ReturnType<typeof createClaudeClipsStore>,
  ) => void,
): Promise<void> => {
  await withTempDir((dir) => {
    const db = openFixture(dir)
    try {
      const saved = createSavedClipsStore(memoryDoc())
      const notes = createClipNotesStore(memoryDoc())
      const emojis = createClipEmojisStore(memoryDoc())
      const read = createClipReadStore(memoryDoc())
      const claude = createClaudeClipsStore(memoryDoc(), () => 7)
      work(createEventsService(createEventsRepository(db), saved, notes, emojis, read, claude), saved, notes, emojis, read, claude)
    } finally {
      db.close()
    }
  })
}

const ids = (events: { id: string }[]) => events.map((event) => event.id)

test('un événement devient une réponse avec les adresses de ses clips', async () => {
  await setup((service, saved, notes, emojis, read) => {
    read.set('e1', true)
    saved.set('e1', true)
    notes.set('e1', 'renard')
    emojis.set('e1', '🦊')
    const [e2, e3, e1] = service.list({ lastOnly: false })
    assert.deepEqual(e1, {
      id: 'e1',
      camera: 'cam-a',
      label: 'mouvement',
      started_at: 100,
      ended_at: 200,
      clip: '/clips/e1',
      clip_h264: '/clips/e1/h264',
      clip_audio: '/clips/e1/audio',
      clip_shapes: '/clips/e1/shapes',
      clip_started_at: 90,
      saved: true,
      note: 'renard',
      emoji: '🦊',
      read: true,
      claude: null,
      orientation: 'portrait',
      labelled: true,
      checked: false,
    })
    // pas de clip, orientation inconnue : paysage
    assert.deepEqual([e2.clip, e2.clip_h264, e2.clip_audio, e2.clip_shapes, e2.saved, e2.note, e2.read, e2.orientation, e2.labelled], [null, null, null, null, false, '', false, 'landscape', false])
    assert.deepEqual([e3.clip, e3.clip_h264, e3.clip_audio, e3.orientation], ['/clips/e3', null, null, 'landscape'])
  })
})

test('les modes de liste : sauvegardés, derniers par caméra, fenêtre, 200 derniers', async () => {
  await setup((service, saved) => {
    saved.set('e1', true)
    saved.set('absent', true)
    assert.deepEqual(ids(service.list({ lastOnly: false, savedOnly: true })), ['e1'])
    assert.deepEqual(ids(service.list({ lastOnly: true })), ['e2', 'e3'])
    assert.deepEqual(ids(service.list({ lastOnly: false })), ['e2', 'e3', 'e1'])
    assert.deepEqual(ids(service.list({ lastOnly: false, camera: 'cam-b' })), ['e3'])
    assert.deepEqual(ids(service.list({ lastOnly: false, from: 250 })), ['e2'])
    assert.deepEqual(ids(service.list({ lastOnly: false, to: 120 })), ['e1'])
  })
})

test('la limite est bornée de 1 à 1000', async () => {
  await setup((service) => {
    assert.equal(service.list({ lastOnly: false, camera: 'cam-a', limit: 0 }).length, 1)
    assert.equal(service.list({ lastOnly: false, camera: 'cam-a', limit: 1 }).length, 1)
    assert.equal(service.list({ lastOnly: false, camera: 'cam-a', limit: 5000 }).length, 2)
  })
})

test('les chemins des clips et la sauvegarde', async () => {
  await setup((service, saved) => {
    assert.equal(service.clipPath('e1'), 'clips/e1.mp4')
    assert.equal(service.clipPath('e1', true), 'clips/e1.h264.mp4')
    assert.equal(service.clipAudioPath('e1'), 'clips/e1.aac')
    assert.equal(service.clipShapesPath('e1'), 'clips/e1.shapes.json')
    assert.equal(service.clipShapesPath('e3'), null)
    assert.equal(service.setSaved('e1', true), true)
    assert.equal(saved.ids().has('e1'), true)
    assert.equal(service.setSaved('e1', false), true)
    assert.equal(saved.ids().has('e1'), false)
    // sans clip (ou inconnu) : rien n'est sauvegardé
    assert.equal(service.setSaved('e2', true), false)
    assert.equal(service.setSaved('absent', true), false)
    assert.equal(saved.ids().size, 0)
  })
})

test('la note d’un clip : posée, vidée, refusée sans clip', async () => {
  await setup((service, _saved, notes) => {
    assert.equal(service.setNote('e1', ' renard '), true)
    assert.equal(notes.all().e1, 'renard')
    assert.equal(service.setNote('e1', ''), true)
    assert.deepEqual(notes.all(), {})
    assert.equal(service.setNote('e2', 'x'), false)
    assert.equal(service.setNote('absent', 'x'), false)
    assert.deepEqual(notes.all(), {})
  })
})

test('l’emoji d’un clip : posé, retiré, refusé sans clip', async () => {
  await setup((service, _saved, _notes, emojis) => {
    assert.equal(service.setEmoji('e1', '🦊'), true)
    assert.equal(emojis.all().e1, '🦊')
    assert.equal(service.list({ lastOnly: false }).find((event) => event.id === 'e1')?.emoji, '🦊')
    assert.equal(service.setEmoji('e1', null), true)
    assert.deepEqual(emojis.all(), {})
    assert.equal(service.setEmoji('e2', '🦊'), false)
    assert.equal(service.setEmoji('absent', '🦊'), false)
    assert.deepEqual(emojis.all(), {})
  })
})

test('un clip lu : marqué, démarqué, refusé sans clip', async () => {
  await setup((service, _saved, _notes, _emojis, read) => {
    assert.equal(service.setRead('e1', true), true)
    assert.equal(read.ids().has('e1'), true)
    assert.equal(service.list({ lastOnly: false }).find((event) => event.id === 'e1')?.read, true)
    assert.equal(service.setRead('e1', false), true)
    assert.equal(read.ids().size, 0)
    assert.equal(service.setRead('e2', true), false)
    assert.equal(service.setRead('absent', true), false)
    assert.equal(read.ids().size, 0)
  })
})

test('un clip repéré par Claude : marqué, porté par ses événements', async () => {
  await setup((service) => {
    assert.equal(service.markClaude('e2', 'person', 'x', 'm'), null)
    assert.deepEqual(service.markClaude('e1', 'animal', 'renard', 'sonnet'), { kind: 'animal', note: 'renard', model: 'sonnet', at: 7, decision: null })
    assert.equal(service.list({ lastOnly: false }).find((event) => event.id === 'e1')?.claude?.kind, 'animal')
  })
})

test('sans document des clips repérés : rien de repéré', async () => {
  await withTempDir((dir) => {
    const db = openFixture(dir)
    try {
      const service = createEventsService(createEventsRepository(db), createSavedClipsStore(memoryDoc()), createClipNotesStore(memoryDoc()), createClipEmojisStore(memoryDoc()), createClipReadStore(memoryDoc()))
      assert.throws(() => service.markClaude('e1', 'animal', 'x', 'm'), /non configurés/)
    } finally {
      db.close()
    }
  })
})

test('un clip que le scan dit vide : rangé pour House Sync, sauf sans clip, sauvegardé ou déjà repéré', async () => {
  await withTempDir((dir) => {
    const db = openFixture(dir)
    try {
      const saved = createSavedClipsStore(memoryDoc())
      const claude = createClaudeClipsStore(memoryDoc(), () => 7)
      const empty = createClaudeEmptyClips(memoryDoc(), () => 8)
      const service = createEventsService(createEventsRepository(db), saved, createClipNotesStore(memoryDoc()), createClipEmojisStore(memoryDoc()), createClipReadStore(memoryDoc()), claude, empty)
      assert.equal(service.markClaudeEmpty('e2', 'sonnet'), null)
      saved.set('e1', true)
      assert.equal(service.markClaudeEmpty('e1', 'sonnet'), false)
      saved.set('e1', false)
      claude.mark('e3', 'animal', 'chat', 'sonnet')
      assert.equal(service.markClaudeEmpty('e3', 'sonnet'), false)
      assert.equal(service.markClaudeEmpty('e1', 'sonnet'), true)
      assert.deepEqual(empty.ids(), ['e1'])
    } finally {
      db.close()
    }
  })
})

test('un clip regardé par le scan : marqué, sauf sans clip ; repéré compte comme regardé, dit vide jamais', async () => {
  await withTempDir((dir) => {
    const db = openFixture(dir)
    try {
      const claude = createClaudeClipsStore(memoryDoc(), () => 7)
      const empty = createClaudeEmptyClips(memoryDoc(), () => 8)
      const checked = createClaudeCheckedStore(memoryDoc())
      const service = createEventsService(createEventsRepository(db), createSavedClipsStore(memoryDoc()), createClipNotesStore(memoryDoc()), createClipEmojisStore(memoryDoc()), createClipReadStore(memoryDoc()), claude, empty, checked)
      const flags = () => Object.fromEntries(service.list({ lastOnly: false }).map((event) => [event.id, event.checked]))
      assert.deepEqual(flags(), { e1: false, e2: false, e3: false })
      assert.equal(service.markChecked('e2'), false)
      assert.equal(service.markChecked('e1'), true)
      claude.mark('e3', 'animal', 'chat', 'sonnet')
      assert.deepEqual(flags(), { e1: true, e2: false, e3: true })
      empty.add('e1', 'sonnet')
      assert.deepEqual(flags(), { e1: false, e2: false, e3: true })
      assert.deepEqual([...checked.ids()], ['e1'])
    } finally {
      db.close()
    }
  })
})

test('un clip regardé avec son résultat : l’analyse entre dans le journal, sans résultat rien n’est journalisé', async () => {
  await withTempDir((dir) => {
    const db = openFixture(dir)
    try {
      const scanLog = createClaudeScanLog(memoryDoc(), () => 9)
      const service = createEventsService(createEventsRepository(db), createSavedClipsStore(memoryDoc()), createClipNotesStore(memoryDoc()), createClipEmojisStore(memoryDoc()), createClipReadStore(memoryDoc()), createClaudeClipsStore(memoryDoc()), createClaudeEmptyClips(memoryDoc()), createClaudeCheckedStore(memoryDoc()), scanLog)
      assert.equal(service.markChecked('e2', { result: 'negative', kind: null, note: '', model: 'sonnet' }), false)
      assert.deepEqual(scanLog.all(), [])
      assert.equal(service.markChecked('e1'), true)
      assert.deepEqual(scanLog.all(), [])
      assert.equal(service.markChecked('e1', { result: 'negative', kind: null, note: '', model: 'sonnet' }), true)
      assert.deepEqual(scanLog.all(), [{ id: 'e1', at: 9, result: 'negative', kind: null, note: '', model: 'sonnet' }])
    } finally {
      db.close()
    }
  })
})

test('sans document des clips regardés : rien n’est rangé', async () => {
  await setup((service) => {
    assert.throws(() => service.markChecked('e1'), /non configurés/)
  })
})

test('sans document des clips vides : rien n’est rangé', async () => {
  await setup((service) => {
    assert.throws(() => service.markClaudeEmpty('e1', 'sonnet'), /non configurés/)
  })
})
