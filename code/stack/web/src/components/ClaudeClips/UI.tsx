import { Button, CameraTile, SectionTitle } from '@house/ui'
import ClipThumb from '@/components/ClipThumb'
import { captionOf, playablePath } from '@/components/SavedClips/helpers'
import {
  ACTIONS_CLASS,
  DROP_LABEL,
  FAILED_CLASS,
  FAILED_TEXT,
  GRID_CLASS,
  INTRO_CLASS,
  INTRO_TEXT,
  ITEM_CLASS,
  KEEP_LABEL,
  KIND_ICON,
  KIND_LABEL,
  KIND_SWATCH_CLASS,
  MODEL_CLASS,
  NOTE_CLASS,
  SECTION_CLASS,
  THUMB_BOX_CLASS,
  THUMB_CLASS,
  THUMB_TURNED_CLASS,
  TITLE_TEXT,
} from './constants'
import type { ClaudeClipsUIProps } from './types'

const ClaudeClipsUI = ({ events, durations, onDuration, failed, onOpen, onDecide }: ClaudeClipsUIProps) => {
  if (events.length === 0) return null
  return (
    <section className={SECTION_CLASS}>
      <SectionTitle text={TITLE_TEXT} />
      <p className={INTRO_CLASS}>{INTRO_TEXT}</p>
      <div className={GRID_CLASS}>
        {events.map((event) => {
          const clip = playablePath(event)
          const seen = event.claude
          return (
            <div key={event.id} className={ITEM_CLASS}>
              <CameraTile
                name={`${seen ? KIND_ICON[seen.kind] : ''} ${event.camera}`.trim()}
                caption={captionOf(event, durations[event.id])}
                media={
                  clip ? (
                    event.orientation === 'portrait' ? (
                      <div className={THUMB_BOX_CLASS}>
                        <ClipThumb className={THUMB_TURNED_CLASS} path={clip} onDuration={(seconds) => onDuration(event.id, seconds)} />
                      </div>
                    ) : (
                      <ClipThumb className={THUMB_CLASS} path={clip} onDuration={(seconds) => onDuration(event.id, seconds)} />
                    )
                  ) : null
                }
                onOpen={() => onOpen(event.id)}
              />
              {seen ? (
                <>
                  <p className={NOTE_CLASS}>
                    <span className={KIND_SWATCH_CLASS[seen.kind]} aria-hidden="true" />
                    {KIND_LABEL[seen.kind]} : {seen.note}
                  </p>
                  <p className={MODEL_CLASS}>vu par {seen.model}</p>
                </>
              ) : null}
              <div className={ACTIONS_CLASS}>
                <Button onClick={() => onDecide(event.id, 'keep')}>{KEEP_LABEL}</Button>
                <Button onClick={() => onDecide(event.id, 'drop')}>{DROP_LABEL}</Button>
                {failed.has(event.id) ? <span className={FAILED_CLASS}>{FAILED_TEXT}</span> : null}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default ClaudeClipsUI
