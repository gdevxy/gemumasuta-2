import type { Id, SceneDraft } from '@/api/contract'

/** Also takes them out of the fight. */
export const sceneWithoutPerson = <Scene extends SceneDraft>(scene: Scene, id: Id): Scene => ({
  ...scene,
  people: scene.people.filter((person) => person !== id),
  fight: scene.fight && { ...scene.fight, foes: scene.fight.foes.filter(({ personId }) => personId !== id) },
})

export const sceneWithoutSecret = <Scene extends SceneDraft>(scene: Scene, id: Id): Scene => ({
  ...scene,
  secrets: scene.secrets.filter((secret) => secret !== id),
})
