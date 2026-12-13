import { lazy, Suspense } from 'react'
import { Notice } from '@house/ui'
import HomeBar from '@/components/HomeBar'
import OpeningsPanel from '@/components/OpeningsPanel'
import { PollActive } from '@/lib/sharedPoll'
import { LOADING_3D_TEXT } from './constants'
import type { HomeProps } from './types'

// Three.js est lourd : la vue 3D est un morceau à part, chargé au premier affichage de la Home.
const House3D = lazy(() => import('@/components/House3D'))

/** L'accueil : la maison et le jardin en 3D (un clic sur une caméra de la scène ouvre sa page). Cachée (`active` faux), la vue 3D ne relit plus rien de l'API. */
const Home = ({ apiKey, onOpenCamera, active = true }: HomeProps) => {
  return (
    <PollActive value={active}>
      <HomeBar apiKey={apiKey} active={active} />
      <Suspense fallback={<Notice text={LOADING_3D_TEXT} />}>
        <House3D apiKey={apiKey} onOpenCamera={onOpenCamera} />
      </Suspense>
      <OpeningsPanel apiKey={apiKey} />
    </PollActive>
  )
}

export default Home
