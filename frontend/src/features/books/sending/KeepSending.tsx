import { lazy, Suspense, useSyncExternalStore } from 'react'
import { areOnTheirWay, watchOnTheirWay } from './onTheirWay'

const Arrivals = lazy(() => import('./Arrivals'))

export const KeepSending = () =>
  useSyncExternalStore(watchOnTheirWay, areOnTheirWay) && <Suspense><Arrivals /></Suspense>
