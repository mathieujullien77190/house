import { Button, Notice, Page, TopBar } from '@house/ui'
import Weather from '@/components/Weather'
import AcPanel from '@/components/AcPanel'
import AiChat from '@/components/AiChat'
import BoxPanel from '@/components/BoxPanel'
import CameraCard from '@/components/CameraCard'
import CameraMosaic from '@/components/CameraMosaic'
import GuestPanel from '@/components/GuestPanel'
import Home from '@/components/Home'
import SavedClips from '@/components/SavedClips'
import ClaudeClips from '@/components/ClaudeClips'
import KeyForm from '@/components/KeyForm'
import Lights from '@/components/Lights'
import PlugPanel from '@/components/PlugPanel'
import ShuttersPanel from '@/components/ShuttersPanel'
import TvPanel from '@/components/TvPanel'
import { DEMO_REPO_URL } from '@/demo/env'
import {
  BACK_CLASS,
  NOTIFY_LABEL,
  NOTIFY_TITLE,
  THEME_LABEL,
  THEME_TITLE,
  BACK_LABEL,
  CHECKING_TEXT,
  DEMO_CLASS,
  DEMO_LINK_CLASS,
  DEMO_LINK_TEXT,
  DEMO_TEXT,
  LOCKED_TEXT,
  NO_CAMERA_TEXT,
  TABS_LABEL,
  TITLE,
} from './constants'
import { eventsOf } from './helpers'
import type { AppUIProps } from './types'

const AppUI = ({
  status,
  message,
  apiKey,
  cameras,
  events,
  mobile,
  notify,
  onNotify,
  theme,
  onTheme,
  demo,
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
  onConnect,
}: AppUIProps) => {
  const ready = status === 'ready'
  // La caméra ouverte en détail, si elle existe encore ; sinon la mosaïque.
  const current = cameras.find((camera) => camera.name === openCamera)
  const statusText = status === 'checking' ? CHECKING_TEXT : status === 'locked' ? LOCKED_TEXT : ''
  // Sur téléphone, la vue d'une caméra est un écran à part : ni titre, ni menu, ni son, ni « Oublier la clé » (le bouton retour est dans la carte).
  if (ready && mobile && tab === 'cameras' && current) {
    return (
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
        others={cameras.filter((other) => other.name !== current.name).map((other) => other.name)}
        onOpenCamera={(name, at, rate, sound) => onOpenCamera(name, undefined, at, rate, sound)}
        onAskAi={onAskAi}
        onBack={() => onOpenCamera(null)}
      />
    )
  }
  // Sur téléphone, la télécommande TV est seule à l'écran : ni titre ni menu, son bouton « Retour » ramène à Home.
  if (ready && mobile && tab === 'tv')
    return (
      <Page>
        <TvPanel apiKey={apiKey} onBack={() => onTab('home')} />
      </Page>
    )
  // Pareil pour le plan des lumières : un écran à part, la flèche retour ramène aux caméras.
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
        // Les boutons du thème et des notifications restent dans la barre (sur téléphone : juste à gauche du sandwich).
        barActions={
          <>
            <Button aria-label={THEME_TITLE[theme]} title={THEME_TITLE[theme]} onClick={onTheme}>
              {THEME_LABEL[theme]}
            </Button>
            {ready && !demo && notify !== 'unsupported' ? (
              <Button
                variant={notify === 'on' ? 'active' : 'default'}
                disabled={notify === 'denied'}
                aria-label={NOTIFY_TITLE[notify]}
                title={NOTIFY_TITLE[notify]}
                onClick={onNotify}
              >
                {NOTIFY_LABEL[notify]}
              </Button>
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
            ) : current ? (
              <>
                <div className={BACK_CLASS}>
                  <Button onClick={() => onOpenCamera(null)}>{BACK_LABEL}</Button>
                </div>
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
                  others={cameras.filter((other) => other.name !== current.name).map((other) => other.name)}
                  onOpenCamera={(name, at, rate, sound) => onOpenCamera(name, undefined, at, rate, sound)}
                  onAskAi={onAskAi}
                />
              </>
            ) : (
              <>
                <CameraMosaic apiKey={apiKey} cameras={cameras} events={events} isRead={isRead} onOpen={onOpenCamera} />
                <SavedClips apiKey={apiKey} onOpenCamera={onOpenCamera} />
                <ClaudeClips apiKey={apiKey} onOpenCamera={onOpenCamera} />
              </>
            )
          ) : null}
          {tab === 'lights' ? <Lights apiKey={apiKey} /> : null}
          {tab === 'shutters' ? <ShuttersPanel apiKey={apiKey} /> : null}
          {tab === 'ac' ? <AcPanel apiKey={apiKey} /> : null}
          {tab === 'plug' ? <PlugPanel apiKey={apiKey} /> : null}
          {tab === 'box' ? <BoxPanel apiKey={apiKey} /> : null}
          {tab === 'tv' ? <TvPanel apiKey={apiKey} /> : null}
          {tab === 'guest' ? <GuestPanel apiKey={apiKey} /> : null}
          {tab === 'ai' ? (
            <AiChat
              apiKey={apiKey}
              focusInput={aiFocus}
              onTab={onTab}
              // Un lien de Claude vers un clip ou l'image d'un instant : la page de la caméra, sur ce clip ou à cet instant.
              onOpenCamera={(camera, eventId, at) => {
                onTab('cameras')
                onOpenCamera(camera, eventId, at)
              }}
            />
          ) : null}
        </>
      ) : null}
    </Page>
  )
}

export default AppUI
