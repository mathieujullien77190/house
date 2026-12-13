import { pairOpening } from '@/lib/api'
import { zigbeePoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import { OFFLINE_TEXT, PAIRING_TEXT, POLL_MS } from './constants'
import { stateOf, summaryOf } from './helpers'
import type { OpeningsPanelProps } from './types'
import UI from './UI'

/** Les détecteurs d'ouverture de la maison, repliés sous la vue 3D : leur état, et « Associer » pour ceux qui manquent. Rien sans `/zigbee`. */
const OpeningsPanel = ({ apiKey }: OpeningsPanelProps) => {
  const { data } = usePoll(zigbeePoll, apiKey, POLL_MS)
  if (!data?.openings) return null
  const send = (id: string | null) => {
    pairOpening(apiKey, id)
      .then((next) => zigbeePoll.set(apiKey, () => next))
      .catch(() => undefined)
  }
  return (
    <UI
      summary={summaryOf(data)}
      note={!data.online ? OFFLINE_TEXT : data.pairing ? PAIRING_TEXT : null}
      rows={data.openings.map((opening) => ({ ...opening, state: stateOf(opening) }))}
      pairing={data.pairing}
      alerting={data.openings.some((opening) => opening.alert)}
      onPair={send}
      onCancel={() => send(null)}
    />
  )
}

export default OpeningsPanel
