import { type ReactNode, useId } from 'react'
import type { Language } from '@/api/contract'
import { classes } from '@/ui'

const upright = (left: string, middle: string, right: string) => (
  <>
    <path d="M0 0h20v40H0z" fill={left} />
    <path d="M20 0h20v40H20z" fill={middle} />
    <path d="M40 0h20v40H40z" fill={right} />
  </>
)

const lying = (top: string, middle: string, bottom: string) => (
  <>
    <path d="M0 0h60v13.4H0z" fill={top} />
    <path d="M0 13.3h60v13.4H0z" fill={middle} />
    <path d="M0 26.7h60V40H0z" fill={bottom} />
  </>
)

/** The red of the diagonals keeps to one side of the white, and changes that side in the middle. */
const British = () => {
  const halves = useId()
  return (
    <>
      <clipPath id={halves}><path d="M30 20h30v20zM30 20v20H0zM30 20H0V0zM30 20V0h30z" /></clipPath>
      <path d="M0 0h60v40H0z" fill="#012169" />
      <path d="M0 0l60 40M60 0L0 40" stroke="#fff" strokeWidth="8" />
      <path d="M0 0l60 40M60 0L0 40" stroke="#c8102e" strokeWidth="5.4" clipPath={`url(#${halves})`} />
      <path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="13.4" />
      <path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="8" />
    </>
  )
}

const Spanish = () => (
  <>
    <path d="M0 0h60v40H0z" fill="#aa151b" />
    <path d="M0 10h60v20H0z" fill="#f1bf00" />
    <path d="M12.5 15v10.5M27.5 15v10.5" stroke="#aa151b" strokeWidth="2" />
    <path d="M15.5 13.6l1.4-2.4h6.2l1.4 2.4z" fill="#aa151b" />
    <path d="M15.5 14.8h9v7.4a4.5 4.5 0 0 1-9 0z" fill="#aa151b" />
    <path d="M20 14.8h4.5v5.4H20zM15.5 20.2H20v6.5a4.5 4.5 0 0 1-4.5-4.5z" fill="#fff" />
  </>
)

const Portuguese = () => (
  <>
    <path d="M0 0h60v40H0z" fill="#da291c" />
    <path d="M0 0h24v40H0z" fill="#046a38" />
    <circle cx="24" cy="20" r="8.7" fill="none" stroke="#ffe900" strokeWidth="2.6" />
    <path d="M18.6 13.4h10.8v7.4a5.4 5.4 0 0 1-10.8 0z" fill="#fff" />
    <path d="M19.9 14.7h8.2v6.1a4.1 4.1 0 0 1-8.2 0z" fill="none" stroke="#da291c" strokeWidth="2.6" />
    <path d="M22.4 17.2h3.2v3.6a1.6 1.6 0 0 1-3.2 0z" fill="#002d74" />
  </>
)

const FLAGS: Record<Language, ReactNode> = {
  en: <British />,
  fr: upright('#000091', '#fff', '#e1000f'),
  de: lying('#000', '#d00', '#ffce00'),
  it: upright('#008c45', '#f4f5f0', '#cd212a'),
  es: <Spanish />,
  pt: <Portuguese />,
  nl: lying('#ae1c28', '#fff', '#21468b'),
}

/** A flag is a country and not a language, so the name of the language always goes with it, at least for those who listen. */
export const Flag = ({ of, className }: { of: Language; className?: string }) => (
  <svg viewBox="0 0 60 40" aria-hidden="true" data-flag={of} className={classes('h-4 w-6 shrink-0 rounded-[3px] outline-1 -outline-offset-1 outline-ink/35', className)}>
    {FLAGS[of]}
  </svg>
)
