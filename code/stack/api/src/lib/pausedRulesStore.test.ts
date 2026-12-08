import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPausedRulesStore, isNeutral, neutralSlots } from './pausedRulesStore.ts'

const slot = { on_motion: { recall_single: [{ action: 'all_off' }] } }

test('tranches neutres : plus rien n’agit, une tranche sans action est déjà neutre', () => {
  assert.equal(isNeutral([slot]), false)
  assert.equal(isNeutral(neutralSlots([slot])), true)
  assert.equal(isNeutral([{}]), true)
})

test('document absent : vide, puis les règles sont gardées et retirées', () => {
  let text: string | null = null
  const store = createPausedRulesStore({
    read: () => {
      if (text === null) throw Object.assign(new Error('absent'), { code: 'ENOENT' })
      return text
    },
    write: (next) => void (text = next),
  })
  assert.deepEqual(store.all(), {})
  store.save('a', [slot])
  store.save('b', [])
  store.remove('a')
  assert.deepEqual(store.all(), { b: [] })
})

test('document illisible : lu comme vide, jamais écrasé', () => {
  let writes = 0
  const store = createPausedRulesStore({ read: () => 'abîmé', write: () => void writes++ })
  assert.deepEqual(store.all(), {})
  assert.throws(() => store.save('a', [slot]))
  assert.throws(() => store.remove('a'))
  assert.equal(writes, 0)
})
