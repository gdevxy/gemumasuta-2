let able: boolean | null = null

/** Browsers that work everything out by themselves do not always admit that it is slow. */
const WITHOUT_A_CHIP = /swiftshader|llvmpipe|softpipe|software|basic render/i

const hasAFastSurface = () => {
  if (typeof WebGL2RenderingContext === 'undefined') return false
  const surface = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  const names = surface?.getExtension('WEBGL_debug_renderer_info')
  const painter = names && surface ? String(surface.getParameter(names.UNMASKED_RENDERER_WEBGL)) : ''
  surface?.getExtension('WEBGL_lose_context')?.loseContext()
  return surface !== null && !WITHOUT_A_CHIP.test(painter)
}

/** Whether this computer can paint a map in a moment. Asked once. */
export const canPaint = () => (able ??= hasAFastSurface())

/** This computer will not do better a second time. */
export class CannotPaint extends Error {}

export const giveUpPainting = () => { able = false }
