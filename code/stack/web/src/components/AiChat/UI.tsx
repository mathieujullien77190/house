import { Button, SectionTitle } from '@house/ui'
import {
  ASSISTANT_CLASS,
  CANCEL_LABEL,
  CODE_BLOCK_CLASS,
  CODE_CLASS,
  EMPTY_TEXT,
  ERROR_BUBBLE_CLASS,
  ERROR_CLASS,
  FORM_CLASS,
  CLOSE_LABEL,
  HEAD_ACTIONS_CLASS,
  HEAD_CLASS,
  SCROLL_CLASS,
  HEADING_CLASS,
  INTRO_CLASS,
  INTRO_TEXT,
  LINK_CLASS,
  LIST_CLASS,
  LIST_ITEMS_CLASS,
  LOADING_TEXT,
  META_CLASS,
  META_USER_CLASS,
  LESS_POINTS_LABEL,
  MORE_CLASS,
  MORE_POINTS_LABEL,
  MORE_LABEL,
  PARAGRAPH_CLASS,
  PENDING_TEXT,
  PLACEHOLDER,
  RESET_CLASS,
  RESET_TEXT,
  RATINGS,
  RATING_CLASS,
  RATING_ON_CLASS,
  RATINGS_CLASS,
  RECAP_CLASS,
  RECAP_DATE_CLASS,
  RECAP_WRITTEN_TEXT,
  RECAP_POINT_CLASS,
  RECAP_POINTS_CLASS,
  ROW_CLASS,
  SECTION_CLASS,
  SEND_LABEL,
  SHOWN_STEPS,
  STEP_CLASS,
  TEXTAREA_CLASS,
  TITLE_TEXT,
  USER_CLASS,
  WORKING_CLASS,
  WORKING_HEAD_CLASS,
  WORKING_TEXT,
} from './constants'
import { blocksOf, elapsedText, inlineOf, recapDateText, timeText } from './helpers'
import type { AiChatUIProps, AiHouseTarget } from './types'

const Inline = ({ text, onLink }: { text: string; onLink: (target: AiHouseTarget) => void }) => (
  <>
    {inlineOf(text).map((part, index) =>
      part.kind === 'link' ? (
        part.target?.kind === 'web' ? (
          <a key={index} className={LINK_CLASS} href={part.target.href} target="_blank" rel="noreferrer">
            {part.text}
          </a>
        ) : part.target ? (
          <button key={index} type="button" className={LINK_CLASS} onClick={() => onLink(part.target as AiHouseTarget)}>
            {part.text}
          </button>
        ) : (
          <span key={index}>{part.text}</span>
        )
      ) : part.kind === 'bold' ? (
        // Le gras peut contenir un lien ou du code : relu comme une ligne.
        <strong key={index}>
          <Inline text={part.text} onLink={onLink} />
        </strong>
      ) : part.kind === 'code' ? (
        <code key={index} className={CODE_CLASS}>
          {part.text}
        </code>
      ) : (
        <span key={index}>{part.text}</span>
      ),
    )}
  </>
)

const Markdown = ({ text, onLink }: { text: string; onLink: (target: AiHouseTarget) => void }) => (
  <>
    {blocksOf(text).map((block, index) =>
      block.kind === 'list' ? (
        <ul key={index} className={LIST_ITEMS_CLASS}>
          {block.items.map((item, at) => (
            <li key={at}>
              <Inline text={item} onLink={onLink} />
            </li>
          ))}
        </ul>
      ) : block.kind === 'code' ? (
        <pre key={index} className={CODE_BLOCK_CLASS}>
          {block.text}
        </pre>
      ) : block.kind === 'heading' ? (
        <p key={index} className={HEADING_CLASS}>
          <Inline text={block.text} onLink={onLink} />
        </p>
      ) : (
        <p key={index} className={PARAGRAPH_CLASS}>
          <Inline text={block.text} onLink={onLink} />
        </p>
      ),
    )}
  </>
)

const AiChatUI = ({ state, items, hidden, onMore, onRate, openRecaps, onToggleRecap, draft, rows, onDraft, onFocus, onSend, onCancel, onLink, busy, error, elapsed, now, listRef, inputRef, onClose }: AiChatUIProps) => {
  const progress = state?.progress ?? null
  const open = progress !== null
  return (
    <section className={SECTION_CLASS}>
      <div className={HEAD_CLASS}>
        <SectionTitle text={TITLE_TEXT} />
        <div className={HEAD_ACTIONS_CLASS}>
          {onClose ? (
            <Button type="button" aria-label={CLOSE_LABEL} title={CLOSE_LABEL} onClick={onClose}>
              ✕
            </Button>
          ) : null}
        </div>
      </div>
      <div ref={listRef} className={SCROLL_CLASS}>
      <p className={INTRO_CLASS}>{INTRO_TEXT}</p>
      <div className={LIST_CLASS}>
        {state === null ? <p className={INTRO_CLASS}>{LOADING_TEXT}</p> : null}
        {state !== null && items.length === 0 ? <p className={INTRO_CLASS}>{EMPTY_TEXT}</p> : null}
        {hidden > 0 ? (
          <div className={MORE_CLASS}>
            <Button type="button" onClick={onMore}>{`${MORE_LABEL} (${hidden})`}</Button>
          </div>
        ) : null}
        {items.map((item) => {
          if (item.kind === 'recap') {
            const { recap } = item
            const more = recap.points.filter((point) => point.more)
            const opened = openRecaps.has(recap.id)
            const shownPoints = opened ? recap.points : recap.points.filter((point) => !point.more)
            return (
              <div key={recap.id} className={RECAP_CLASS}>
                <p className={RECAP_DATE_CLASS}>{recapDateText(recap)}</p>
                <span className={META_CLASS}>{`${RECAP_WRITTEN_TEXT} ${timeText(recap.at, now)}`}</span>
                <p className={HEADING_CLASS}>{recap.title}</p>
                {recap.summary ? <Markdown text={recap.summary} onLink={onLink} /> : null}
                <ul className={RECAP_POINTS_CLASS}>
                  {shownPoints.map((point) => (
                    <li key={point.id} className={RECAP_POINT_CLASS}>
                      <div>
                        <Inline text={point.text} onLink={onLink} />
                      </div>
                      <div className={RATINGS_CLASS}>
                        {RATINGS.map((rating) => (
                          <button
                            key={rating.id}
                            type="button"
                            title={rating.label}
                            aria-pressed={point.rating === rating.id}
                            className={point.rating === rating.id ? RATING_ON_CLASS : RATING_CLASS}
                            onClick={() => onRate(recap.id, point.id, rating.id)}
                          >
                            {`${rating.icon} ${rating.label}`}
                          </button>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
                {more.length > 0 ? (
                  <div>
                    <Button type="button" onClick={() => onToggleRecap(recap.id)}>
                      {opened ? LESS_POINTS_LABEL : `${MORE_POINTS_LABEL} (${more.length})`}
                    </Button>
                  </div>
                ) : null}
              </div>
            )
          }
          const { message } = item
          return message.role === 'reset' ? (
            <p key={message.id} className={RESET_CLASS}>
              {`${RESET_TEXT} · ${timeText(message.at, now)}`}
            </p>
          ) : message.role === 'user' ? (
            <div key={message.id} className={LIST_CLASS}>
              <p className={USER_CLASS}>{message.text}</p>
              <span className={META_USER_CLASS}>{timeText(message.at, now)}</span>
            </div>
          ) : (
            <div key={message.id} className={message.status === 'error' ? ERROR_BUBBLE_CLASS : ASSISTANT_CLASS}>
              {message.status === 'error' ? message.text : <Markdown text={message.text} onLink={onLink} />}
              <span className={META_CLASS}>{timeText(message.at, now)}</span>
            </div>
          )
        })}
        {progress ? (
          <div className={WORKING_CLASS}>
            <div className={WORKING_HEAD_CLASS}>
              <span>{elapsed === null ? PENDING_TEXT : `${WORKING_TEXT} · ${elapsedText(elapsed)}`}</span>
              <Button onClick={onCancel}>{CANCEL_LABEL}</Button>
            </div>
            {progress.steps.slice(-SHOWN_STEPS).map((step, index) => (
              <span key={index} className={STEP_CLASS}>
                {`› ${step}`}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      </div>
      <form
        className={FORM_CLASS}
        onSubmit={(event) => {
          event.preventDefault()
          onSend()
        }}
      >
        <div className={ROW_CLASS}>
          <textarea
            ref={inputRef}
            className={TEXTAREA_CLASS}
            rows={rows}
            value={draft}
            placeholder={PLACEHOLDER}
            onChange={(event) => onDraft(event.target.value)}
            onFocus={onFocus}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                onSend()
              }
            }}
          />
          <Button type="submit" variant="active" disabled={busy || open || draft.trim() === ''}>
            {SEND_LABEL}
          </Button>
        </div>
        {error ? <span className={ERROR_CLASS}>{error}</span> : null}
      </form>
    </section>
  )
}

export default AiChatUI
