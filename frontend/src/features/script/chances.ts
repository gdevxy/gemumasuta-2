import type { Id, Scene, Secret } from '@/api/contract'

export interface Chances {
  secret: Secret
  scenes: { id: Id; name: string }[]
}

/** Where each secret can come out. */
export const chancesOf = (secrets: Secret[], scenes: Scene[]): Chances[] =>
  secrets.map((secret) => ({
    secret,
    scenes: scenes.filter((scene) => scene.secrets.includes(secret.id)).map(({ id, name }) => ({ id, name })),
  }))
