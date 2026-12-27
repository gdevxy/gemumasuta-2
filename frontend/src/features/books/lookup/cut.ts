export interface Span { top: number; bottom: number }

/** The lowest line up to `most` that goes through none of the parts, or null when too little would stay above it. */
export function cleanCut(parts: Span[], most: number): number | null {
  const lines = parts.map(({ bottom }) => bottom).filter((line) => line <= most && line >= most / 2 && !parts.some(({ top, bottom }) => top < line - 1 && bottom > line + 1))
  return lines.length > 0 ? Math.max(...lines) : null
}
