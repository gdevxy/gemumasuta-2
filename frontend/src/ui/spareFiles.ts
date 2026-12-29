let onTheWay = 0
const missed = new Set<unknown>()

/** Loads something that has a replacement on the screen, so a missing file is no reason to load the whole page again. */
export const loadSpare = async <T>(load: () => Promise<T>): Promise<T> => {
  onTheWay += 1
  try {
    return await load()
  } catch (error) {
    missed.add(error)
    throw error
  } finally {
    onTheWay -= 1
  }
}

export const isLoadingSpare = () => onTheWay > 0

/** Whether this very error came from something with a replacement. */
export const wasSpare = (error: unknown) => missed.has(error)
