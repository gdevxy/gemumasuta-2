import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { SignInProvider } from '@/api/contract'
import { isKnownSignIn, SIGN_IN_NAMES } from '@/api/identity'

export interface Outcome { connected?: SignInProvider; trouble?: string }

const taken = (provider: string | null) =>
  `This ${isKnownSignIn(provider) ? `${SIGN_IN_NAMES[provider]} ` : ''}account already has stories of its own here. Sign in with it and delete that account first, if you want to connect it to this one.`

/** Anybody can write an address, so nothing of it is shown as it stands there. */
function outcomeOf(search: string): Outcome {
  const said = new URLSearchParams(search)
  const connected = said.get('connected')
  if (isKnownSignIn(connected)) return { connected }
  switch (said.get('connect')) {
    case 'taken': return { trouble: taken(said.get('with')) }
    case 'expired': return { trouble: 'That took too long, so nothing was connected. Please try again.' }
    case 'failed': return { trouble: "Connecting didn't work, so nothing has changed. Please try again." }
    default: return {}
  }
}

/** What came of connecting a way to sign in. It leaves the address at once, so that a reload does not say it again. */
export function useOutcome(): Outcome {
  const { search, hash } = useLocation()
  const navigate = useNavigate()
  const [outcome] = useState(() => outcomeOf(search))
  useEffect(() => {
    if (search) void navigate({ search: '', hash }, { replace: true, preventScrollReset: true })
  }, [search, hash, navigate])
  return outcome
}
