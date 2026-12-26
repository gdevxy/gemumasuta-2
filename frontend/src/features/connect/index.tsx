import { useSearchParams } from 'react-router'
import { AllowPage, Failed } from './AllowPage'
import { ConnectPage } from './ConnectPage'

export function Connect() {
  const [search] = useSearchParams()
  const state = search.get('state')
  if (search.has('failed')) return <Failed />
  return state ? <AllowPage clientId={search.get('client_id') ?? ''} state={state} /> : <ConnectPage />
}
