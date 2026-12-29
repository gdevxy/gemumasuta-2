import type { SceneTitleProps } from '@/faces'
import { StoryText } from '@/ui'

/** Somebody carries a candle past it, from the first letter to the last. */
export const SceneTitle = ({ name, place, reading }: SceneTitleProps) => (
  <>
    <h1 className="out-of-the-dark font-display text-hero"><StoryText or="A place without a name">{name}</StoryText></h1>
    <p className="mt-2 text-lg">{place && <><StoryText>{place}</StoryText>{reading && '. '}</>}{reading}</p>
  </>
)
