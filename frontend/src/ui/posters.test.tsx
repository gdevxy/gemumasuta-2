import { render } from '@testing-library/react'
import type { Mood } from '@/api/contract'
import { Poster } from './posters'

const drawn = (mood: Mood, seed: string) => render(<Poster mood={mood} seed={seed} />).container.innerHTML
const SCENES = ['scene-one', 'scene-two', 'scene-three', 'scene-four', 'scene-five', 'scene-six']

it.each<Mood>(['STREET', 'INTERIOR', 'INDUSTRIAL', 'CLINICAL', 'OPEN_ROAD', 'SKYLINE'])('draws every %s scene in its own way, and always the same', (mood) => {
  expect(new Set(SCENES.map((scene) => drawn(mood, scene))).size).toBe(SCENES.length)
  expect(drawn(mood, 'scene-one')).toBe(drawn(mood, 'scene-one'))
})
