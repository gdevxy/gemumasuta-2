let onTheWay = 0

/** While this loads, a file that is missing is no reason to load the whole page again, because there is something else to show. */
export const loadSpare = async <T>(load: () => Promise<T>): Promise<T> => {
  onTheWay += 1
  try {
    return await load()
  } finally {
    onTheWay -= 1
  }
}

export const isLoadingSpare = () => onTheWay > 0
