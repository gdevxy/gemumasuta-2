const LONGEST_ROW = 10

/** Two rows of the same length can be counted at a glance, one and a bit cannot. */
export const columnsFor = (count: number) => Math.ceil(count / Math.ceil(count / LONGEST_ROW))
