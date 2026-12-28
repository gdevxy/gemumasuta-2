import published from './lights.json'
import type { Shining } from './places'

const LIGHTS: Record<string, readonly unknown[] | undefined> = published

/** Where something burns or shines in one of our pictures. Written down by `scenery/render.py`. */
export const lightsIn = (picture: string) => (LIGHTS[picture] ?? []) as readonly Shining[]
