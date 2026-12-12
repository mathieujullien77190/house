import { Button, Notice, Page, TopBar } from '@house/ui'
import { SiClaude } from 'react-icons/si'
import Weather from '@/components/Weather'
import AcPanel from '@/components/AcPanel'
import AiChat from '@/components/AiChat'
import Alarms from '@/components/Alarms'
import Automations from '@/components/Automations'
import BoxPanel from '@/components/BoxPanel'
import CameraCard from '@/components/CameraCard'
import CameraMosaic from '@/components/CameraMosaic'
import GuestPanel from '@/components/GuestPanel'
import Home from '@/components/Home'
import SavedClips from '@/components/SavedClips'
import KeyForm from '@/components/KeyForm'
import Lights from '@/components/Lights'
import PlugPanel from '@/components/PlugPanel'
import ShuttersPanel from '@/components/ShuttersPanel'
import { DEMO_REPO_URL } from '@/demo/env'
import {
  AI_PANEL_CLASS,
  BACK_CLASS,
  CRUMB_CURRENT_CLASS,
  CRUMB_LABEL,
  CRUMB_LINK_CLASS,
  CRUMB_ROOT,
  CRUMB_SEPARATOR,
  CRUMB_SEPARATOR_CLASS,
  CLAUDE_BAR_CLASS,
  CLAUDE_BUTTON_CLASS,
  CLAUDE_FAB_CLASS,
  CLAUDE_FAB_ICON_CLASS,
  CLAUDE_FAB_OPEN_CLASS,
  FAB_UNREAD_CLASS,
  CLAUDE_ICON_CLASS,
  CLAUDE_TITLE,
  UNREAD_CLASS,
  THEME_LABEL,
  THEME_TITLE,
  CHECKING_TEXT,
  DEMO_CLASS,
  DEMO_LINK_CLASS,
  DEMO_LINK_TEXT,
  DEMO_QUIT_LABEL,
  DEMO_TEXT,
  LOCKED_TEXT,
  NO_CAMERA_TEXT,
  TABS_LABEL,
  TITLE,
} from './constants'
import { LIGHT_ONLY_CAMERAS } from '@/components/CameraCard/constants'
import { eventsOf, neighbour } from './helpers'
import type { AppUIProps } from './types'

const AppUI = ({
  status,
  message,
  apiKey,
  cameras,
  events,
  mobile,
  theme,
  onTheme,
  demo,
  onQuitDemo,
  tab,
  openCamera,
  openEvent,
  openAt,
  openRate,
  openSound,
  isRead,
  onRead,
  onOpenCamera,
  tabs,
  onTab,
  onAskAi,
  aiFocus,
  aiOpen,
  onAiToggle,
  onAiClose,
  aiUnread,
  onConnect,
}: AppUIProps) => {
  const ready = status === 'ready'
  // La caméra ouverte en détail, si elle existe encore ; sinon la mosaïque.
  const current = cameras.find((camera) => camera.name === openCamera)
  const statusText = status === 'checking' ? CHECKING_TEXT : status === 'locked' ? LOCKED_TEXT : ''
  // La fenêtre du chat, par-dessus tout. Sur téléphone elle prend l'écran : un lien vers une caméra ou une page la ferme pour la montrer.
  const aiPanel =
    ready && aiOpen ? (
      <div className={AI_PANEL_CLASS} role="dialog" aria-label={CLAUDE_TITLE}>
        <AiChat
          apiKey={apiKey}
          focusInput={aiFocus}
          onClose={onAiClose}
          onTab={(next) => {
            if (mobile) onAiClose()
            onTab(next)
          }}
          // Un lien de Claude vers un clip ou l'image d'un instant : la page de la caméra, sur ce clip ou à cet instant.
          onOpenCamera={(camera, eventId, at) => {
            if (mobile) onAiClose()
            onTab('cameras')
            onOpenCamera(camera, eventId, at)
          }}
        />
      </div>
    ) : null
  return (
    <Page>
      <TopBar
        title={TITLE}
        // Un clic sur le titre rafraîchit la page (elle se rouvre sur l'onglet de départ, `DEFAULT_TAB`).
        onTitle={ready ? () => window.location.reload() : undefined}
        status={message || statusText}
        tone={message ? 'error' : 'muted'}
        info={ready ? <Weather apiKey={apiKey} /> : undefined}
        tabs={ready ? { label: TABS_LABEL, options: tabs, value: tab, onChange: onTab } : undefined}
        // Les boutons du thème et de Claude restent dans la barre (sur téléphone : juste à gauche du sandwich).
        barActions={
          <>
            <Button aria-label={THEME_TITLE[theme]} title={THEME_TITLE[theme]} onClick={onTheme}>
              {THEME_LABEL[theme]}
            </Button>
            {ready && !demo ? (
              <span className={CLAUDE_BAR_CLASS}>
                <Button variant={aiOpen ? 'active' : 'default'} aria-label={aiUnread > 0 ? `${CLAUDE_TITLE} (${aiUnread})` : CLAUDE_TITLE} title={CLAUDE_TITLE} onClick={onAiToggle}>
                  <span className={CLAUDE_BUTTON_CLASS}>
                    <SiClaude className={CLAUDE_ICON_CLASS} aria-hidden />
                    {aiUnread > 0 ? <span className={UNREAD_CLASS}>{aiUnread}</span> : null}
                  </span>
                </Button>
              </span>
            ) : null}
          </>
        }
      />

      {demo ? (
        <p className={DEMO_CLASS}>
          {DEMO_TEXT}
          <a className={DEMO_LINK_CLASS} href={DEMO_REPO_URL} target="_blank" rel="noreferrer">
            {DEMO_LINK_TEXT}
          </a>
          {onQuitDemo ? <Button onClick={onQuitDemo}>{DEMO_QUIT_LABEL}</Button> : null}
        </p>
      ) : null}

      {!ready ? <KeyForm busy={status === 'checking'} onSubmit={onConnect} /> : null}

      {ready ? (
        <>
          {/* La Home reste montée quand on change d'onglet (juste cachée) : la vue 3D garde sa scène et son point de vue pendant la session ; cachée, elle ne relit plus l'API (`active`). */}
          <div hidden={tab !== 'home'}>
            <Home
              apiKey={apiKey}
              active={tab === 'home'}
              onOpenCamera={(camera, eventId) => {
                onTab('cameras')
                onOpenCamera(camera, eventId)
              }}
            />
          </div>
          {tab === 'cameras' ? (
            cameras.length === 0 ? (
              <Notice text={NO_CAMERA_TEXT} />
            ) : current && mobile ? (
              // Sur téléphone, la vue d'une caméra prend tout l'écran (position fixe, par-dessus la barre) : ni titre, ni menu. Elle reste dans la page, où
              // Home est montée (cachée) : en la fermant, la vue 3D n'est pas reconstruite (c'était lent).
              <CameraCard
                // Une autre caméra (un clic sur une icône de caméra) : l'écran est recréé, rien de la précédente ne reste (lampe, prise, zone, clip, son).
                key={current.name}
                apiKey={apiKey}
                camera={current}
                events={eventsOf(events, current.name)}
                initialEventId={openEvent}
                initialCursor={openAt}
                initialRate={openRate}
                initialSound={openSound}
                onRead={onRead}
                onOpenCamera={(name, at, rate, sound) => onOpenCamera(name, undefined, at, rate, sound)}
                onAskAi={onAskAi}
                next={neighbour(cameras, current, 1, LIGHT_ONLY_CAMERAS)}
                previous={neighbour(cameras, current, -1, LIGHT_ONLY_CAMERAS)}
                onBack={() => onOpenCamera(null)}
              />
            ) : current ? (
              <>
                <nav className={BACK_CLASS} aria-label={CRUMB_LABEL}>
                  <button type="button" className={CRUMB_LINK_CLASS} onClick={() => onOpenCamera(null)}>
                    {CRUMB_ROOT}
                  </button>
                  <span className={CRUMB_SEPARATOR_CLASS} aria-hidden="true">
                    {CRUMB_SEPARATOR}
                  </span>
                  <span className={CRUMB_CURRENT_CLASS} aria-current="page">
                    {current.name}
                  </span>
                </nav>
                <CameraCard
                  key={current.name}
                  apiKey={apiKey}
                  camera={current}
                  events={eventsOf(events, current.name)}
                  initialEventId={openEvent}
                  initialCursor={openAt}
                  initialRate={openRate}
                  initialSound={openSound}
                  onRead={onRead}
                  next={neighbour(cameras, current, 1, LIGHT_ONLY_CAMERAS)}
                  previous={neighbour(cameras, current, -1, LIGHT_ONLY_CAMERAS)}
                  onOpenCamera={(name, at, rate, sound) => onOpenCamera(name, undefined, at, rate, sound)}
                  onAskAi={onAskAi}
                />
              </>
            ) : (
              <>
                <CameraMosaic apiKey={apiKey} cameras={cameras} events={events} isRead={isRead} onOpen={onOpenCamera} />
                <SavedClips apiKey={apiKey} onOpenCamera={onOpenCamera} />
              </>
            )
          ) : null}
          {tab === 'lights' ? <Lights apiKey={apiKey} /> : null}
          {tab === 'shutters' ? <ShuttersPanel apiKey={apiKey} /> : null}
          {tab === 'ac' ? <AcPanel apiKey={apiKey} /> : null}
          {tab === 'plug' ? <PlugPanel apiKey={apiKey} /> : null}
          {tab === 'box' ? <BoxPanel apiKey={apiKey} /> : null}
          {tab === 'guest' ? <GuestPanel apiKey={apiKey} /> : null}
          {tab === 'automations' ? <Automations apiKey={apiKey} /> : null}
          {tab === 'alarms' ? <Alarms apiKey={apiKey} /> : null}
        </>
      ) : null}
      {aiPanel}
      {/* Sur grand écran : le bouton rond de Claude, fixé en bas à droite ; il ouvre et ferme la fenêtre du chat, posée juste au-dessus. */}
      {ready && !demo ? (
        <button
          type="button"
          className={aiOpen ? CLAUDE_FAB_OPEN_CLASS : CLAUDE_FAB_CLASS}
          aria-label={aiUnread > 0 ? `${CLAUDE_TITLE} (${aiUnread})` : CLAUDE_TITLE}
          aria-expanded={aiOpen}
          title={CLAUDE_TITLE}
          onClick={onAiToggle}
        >
          <SiClaude className={CLAUDE_FAB_ICON_CLASS} aria-hidden />
          {aiUnread > 0 ? <span className={FAB_UNREAD_CLASS}>{aiUnread}</span> : null}
        </button>
      ) : null}
    </Page>
  )
}

export default AppUI
