import type { ComponentType } from 'react'

/** Boxes with one kind of damage are empty or `GRAVER`. */
export type BoxMark = 'EMPTY' | 'LIGHTER' | 'GRAVER'

export interface DamageBox {
  mark: BoxMark
  /** What the game calls this step. Mostly empty. */
  name: string
  /** What the box has to be called as a button. */
  label: string
}

/** Takes the same room as the usual boxes, so that nothing moves when it arrives: 36 pixels for a row of `columnsFor` boxes that only show, 4 between rows, and one line for the legend. */
export interface DamageBoxesProps {
  /** The first ones are marked first, and the graver ones stand before the lighter ones. */
  boxes: readonly DamageBox[]
  /** What the two kinds are called, and how many boxes have them, also when that is none. Has to be readable beside the marks. Empty with one kind of damage. The screen says itself how many boxes are left. */
  legend: readonly { mark: Exclude<BoxMark, 'EMPTY'>; word: string; count: number }[]
  /** When it is there, every box is a button that is pressed while it is marked. Otherwise boxes only show, and are hidden from screen readers, because the legend is read. */
  onPress?: (step: number) => void
}

/** Fills whatever holds it, from 36 pixels to a whole drawer. Its initials tell people apart, and screen readers skip it. */
export interface PortraitCardProps {
  name: string
}

/** The only heading of the first level on its page. */
export interface SceneTitleProps {
  name: string
  /** Where it is. May be empty. */
  place: string
  /** How long it takes to read. May be empty. */
  reading: string
}

/** Lies over the picture and below everything else, and keeps words on it readable. */
export interface VeilProps {
  /** `scene` shows the picture behind a large title, `quiet` keeps it out of the way of dense pages. */
  tone: 'scene' | 'quiet'
  /** Nobody knows how bright a picture is that somebody brought. */
  brought: boolean
}

export interface Parts {
  DamageBoxes: DamageBoxesProps
  PortraitCard: PortraitCardProps
  SceneTitle: SceneTitleProps
  Veil: VeilProps
}

/** The parts a face draws itself. It gets the same as the usual part, and offers the same names, controls and order. */
export type Signature = { readonly [Name in keyof Parts]?: ComponentType<Parts[Name]> }
