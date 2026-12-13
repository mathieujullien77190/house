import { flush } from '@/test/fetch'
import * as api from './api'
import { acPoll, castPoll, eventsPoll, fridgePoll, lightsPoll, livePoll, plugPoll, powerPoll, sensorsPoll, shuttersPoll, zigbeePoll } from './polls'

vi.mock('./api', () => ({
  fetchAc: vi.fn(() => Promise.resolve('ac')),
  fetchCast: vi.fn(() => Promise.resolve('cast')),
  fetchEvents: vi.fn(() => Promise.resolve('events')),
  fetchFridge: vi.fn(() => Promise.resolve('fridge')),
  fetchLights: vi.fn(() => Promise.resolve('lights')),
  fetchLive: vi.fn(() => Promise.resolve('live')),
  fetchPlug: vi.fn(() => Promise.resolve('plug')),
  fetchPower: vi.fn(() => Promise.resolve('power')),
  fetchSensors: vi.fn(() => Promise.resolve('sensors')),
  fetchShutters: vi.fn(() => Promise.resolve('shutters')),
  fetchZigbee: vi.fn(() => Promise.resolve('zigbee')),
}))

describe('polls', () => {
  it.each([
    ['cast', castPoll, api.fetchCast],
    ['events', eventsPoll, api.fetchEvents],
    ['live', livePoll, api.fetchLive],
    ['power', powerPoll, api.fetchPower],
    ['lights', lightsPoll, api.fetchLights],
    ['sensors', sensorsPoll, api.fetchSensors],
    ['plug', plugPoll, api.fetchPlug],
    ['fridge', fridgePoll, api.fetchFridge],
    ['ac', acPoll, api.fetchAc],
    ['shutters', shuttersPoll, api.fetchShutters],
    ['zigbee', zigbeePoll, api.fetchZigbee],
  ] as const)('%s : lit sa ressource avec la clé', async (name, poll, fetcher) => {
    const stop = poll.want('k', 1000)
    await flush()
    stop()
    expect(fetcher).toHaveBeenCalledWith('k')
    expect(poll.get('k').data).toBe(name)
  })
})
