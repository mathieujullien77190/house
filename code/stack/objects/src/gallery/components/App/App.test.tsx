import { act, fireEvent, render, screen } from '@testing-library/react'
import type { Mesh, MeshBasicMaterial, Object3D } from 'three'
import { stubCanvasContext } from '@/test/canvas'
import * as glb from '@/gallery/scene/exportGlb'
import { createViewer } from '@/gallery/scene/viewer'
import App from './App'

vi.mock('@/gallery/scene/viewer', () => ({ createViewer: vi.fn() }))

const viewer = { show: vi.fn(), pace: vi.fn(), dispose: vi.fn() }
const button = (name: string) => screen.getByRole('button', { name })
/** Déplie un rayon (replié à l'ouverture). */
const unfold = (name: string) => fireEvent.click(button(name))
/** Choisit un objet d'un rayon replié. */
const pick = (category: string, name: string) => {
  if (screen.getByRole('button', { name: category }).getAttribute('aria-expanded') === 'false') unfold(category)
  fireEvent.click(button(name))
}
const control = (name: string) => screen.getByLabelText(new RegExp(`^${name}`))

beforeEach(async () => {
  stubCanvasContext(null)
  const { Vector3 } = await import('three')
  viewer.show.mockReset().mockReturnValue(new Vector3(1, 2, 0.5))
  viewer.pace.mockReset()
  viewer.dispose.mockReset()
  vi.mocked(createViewer).mockReset().mockReturnValue(viewer)
})

describe('la galerie', () => {
  it('liste les objets par rayon, les animaux en premier et dépliés, et montre le premier, avec sa taille', () => {
    const { unmount } = render(<App />)
    const categories = ['Animaux', 'Cuisine', 'Domotique', 'Salon', 'Chambres', 'Luminaires', 'Décoration', 'Maison', 'Jardin', 'Potager', 'Plantes']
    const headers = screen.getAllByRole('button').filter((item) => item.hasAttribute('aria-expanded'))
    expect(headers.map((item) => item.textContent?.slice(0, -1))).toEqual(categories)
    expect(headers.map((item) => item.getAttribute('aria-expanded'))).toEqual(['true', ...categories.slice(1).map(() => 'false')])
    expect(screen.getByRole('heading', { name: 'Moineau', level: 2 })).toBeInTheDocument()
    for (const name of ['Mésange charbonnière', 'Mésange huppée', 'Chardonneret', 'Pigeon', 'Renard']) expect(screen.queryByRole('button', { name: new RegExp(name, 'i') })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Caméra Reolink' })).not.toBeInTheDocument()
    expect(screen.getByText('Largeur 1,00 m · Profondeur 0,50 m · Hauteur 2,00 m')).toBeInTheDocument()
    expect(viewer.show.mock.calls.at(-1)?.[1]).toBe(true)
    unmount()
    expect(viewer.dispose).toHaveBeenCalled()
  })

  it('un rayon se déplie et se replie', () => {
    render(<App />)
    unfold('Domotique')
    expect(button('Caméra Reolink')).toBeInTheDocument()
    unfold('Domotique')
    expect(screen.queryByRole('button', { name: 'Caméra Reolink' })).not.toBeInTheDocument()
  })

  it('un réglage reconstruit l’objet sans déplacer la vue ; « Réinitialiser » revient au départ', () => {
    render(<App />)
    pick('Domotique', 'Caméra Reolink')
    fireEvent.change(control('Couleur'), { target: { value: '#112233' } })
    expect(control('Couleur')).toHaveValue('#112233')
    expect(viewer.show.mock.calls.at(-1)?.[1]).toBe(false)
    fireEvent.click(button('Réinitialiser'))
    expect(control('Couleur')).toHaveValue('#f2f2ee')
  })

  it('curseurs, interrupteurs, choix et affichage', () => {
    render(<App />)
    pick('Jardin', 'Pergola et glycine')
    fireEvent.change(control('Quantité de glycine'), { target: { value: '1.5' } })
    expect(screen.getByText('1,5')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Glycine' }))
    fireEvent.change(control('Affichage'), { target: { value: 'wire' } })
    expect(control('Affichage')).toHaveValue('wire')
    pick('Maison', 'Plaque murale')
    fireEvent.change(control('Modèle'), { target: { value: 'double' } })
    expect(control('Modèle')).toHaveValue('double')
    // Un objet sans réglage n'a rien à réinitialiser.
    pick('Domotique', 'Répéteur WiFi')
    expect(screen.queryByRole('button', { name: 'Réinitialiser' })).not.toBeInTheDocument()
  })

  it('en Matrix, le fond est noir et un appareil connecté est en blanc plein, pas les autres objets', () => {
    render(<App />)
    const host = vi.mocked(createViewer).mock.calls[0][0]
    const fill = () => {
      const colors: number[] = []
      ;(viewer.show.mock.calls.at(-1)![0] as Object3D).traverse((child) => {
        if ((child as Mesh).isMesh) colors.push(((child as Mesh).material as MeshBasicMaterial).color.getHex())
      })
      return [...new Set(colors)]
    }
    fireEvent.change(control('Affichage'), { target: { value: 'matrix' } })
    expect(host.style.background).toBe('rgb(5, 7, 10)')
    pick('Domotique', 'Pont Hue')
    expect(fill()).toEqual([0xffffff])
    pick('Salon', 'Pouf')
    expect(fill()).toEqual([0x05070a])
    fireEvent.change(control('Affichage'), { target: { value: 'textured' } })
    expect(host.style.background).toBe('')
  })

  it('un animal se met en pause et change de vitesse', () => {
    render(<App />)
    fireEvent.click(button('Renard'))
    expect(viewer.pace).toHaveBeenLastCalledWith(1)
    fireEvent.change(control('Vitesse'), { target: { value: '2' } })
    expect(viewer.pace).toHaveBeenLastCalledWith(2)
    fireEvent.click(button('Pause'))
    expect(viewer.pace).toHaveBeenLastCalledWith(0)
    expect(button('Lecture')).toBeInTheDocument()
  })

  it('télécharge le .glb avec les réglages, et dit s’il échoue', async () => {
    const made = vi.spyOn(glb, 'exportGlb').mockResolvedValue(new ArrayBuffer(2))
    const save = vi.spyOn(glb, 'download').mockImplementation(() => undefined)
    render(<App />)
    await act(async () => fireEvent.click(button('Télécharger en .glb')))
    expect(save).toHaveBeenCalledWith('sparrow.glb', expect.any(ArrayBuffer))
    expect(made.mock.calls[0][2]).toBe('textured')
    made.mockRejectedValue(new Error('non'))
    await act(async () => fireEvent.click(button('Télécharger en .glb')))
    expect(screen.getByText('Le fichier n’a pas pu être préparé.')).toBeInTheDocument()
  })

  it('sans WebGL, le dit', async () => {
    vi.mocked(createViewer).mockImplementation(() => {
      throw new Error('pas de WebGL')
    })
    await act(async () => {
      render(<App />)
    })
    expect(screen.getByText('Ce navigateur ne sait pas afficher la 3D.')).toBeInTheDocument()
    fireEvent.click(button('Renard'))
  })
})
