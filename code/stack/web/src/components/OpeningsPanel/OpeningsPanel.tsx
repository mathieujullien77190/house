import { zigbeePoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import { OFFLINE_TEXT, POLL_MS } from './constants'
import { stateOf, summaryOf } from './helpers'
import type { OpeningsPanelProps } from './types'
import UI from './UI'

/** Les détecteurs d'ouverture de la maison, sous la vue 3D : la liste et leur état, en lecture seule. Rien sans `/zigbee`. */
const OpeningsPanel = ({ apiKey }: OpeningsPanelProps) => {
  const { data } = usePoll(zigbeePoll, apiKey, POLL_MS)
  if (!data?.openings) return null
  return (
    <UI
      summary={summaryOf(data)}
      note={data.online ? null : OFFLINE_TEXT}
      rows={data.openings.map((opening) => ({ ...opening, state: stateOf(opening) }))}
      alerting={data.openings.some((opening) => opening.alert)}
    />
  )
}

export default OpeningsPanel
