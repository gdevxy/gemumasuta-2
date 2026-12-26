const LIST = new Intl.ListFormat('en-GB')

/** "Ines, Tolliver and Koh" */
export const listed = (words: string[]) => LIST.format(words)
