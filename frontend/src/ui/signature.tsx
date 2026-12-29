import { Component, type ComponentType, createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import type { Face, Parts, Signature } from '@/faces'
import { useFace } from './GameFace'
import { loadSpare } from './spareFiles'

type Load = NonNullable<Face['signature']>
interface Loaded { by: Load; signature: Signature }

/** What has been loaded stays until the page is left. */
const kept = new WeakMap<Load, Loaded>()
const onTheWay = new WeakMap<Load, Promise<void>>()

const SignatureContext = createContext<Loaded | null>(null)

const fetchOnce = async (by: Load) => {
  try {
    kept.set(by, { by, signature: (await loadSpare(by)).signature })
  } catch {
    onTheWay.delete(by)
  }
}

/** Whoever asks twice waits for the same answer. One that failed is asked for again with the next story. */
const load = (by: Load) => {
  const coming = onTheWay.get(by) ?? fetchOnce(by)
  onTheWay.set(by, coming)
  return coming
}

/** Everything inside may show the parts only this game has, as soon as they are here. */
export function WithSignature({ children }: { children: ReactNode }) {
  const { signature: by } = useFace()
  const [, setTried] = useState<Load>()
  useEffect(() => {
    if (!by) return
    let left = false
    void load(by).then(() => {
      if (!left) setTried(() => by)
    })
    return () => {
      left = true
    }
  }, [by])
  return <SignatureContext value={(by && kept.get(by)) ?? null}>{children}</SignatureContext>
}

/** A part of the screen as the game draws it, or as usual while that is not there or is broken. */
export function Part<Name extends keyof Parts>({ name, usual: Usual, with: props }: { name: Name; usual: ComponentType<Parts[Name]>; with: Parts[Name] }) {
  const { signature: by } = useFace()
  const loaded = useContext(SignatureContext)
  const Own: ComponentType<Parts[Name]> | undefined = loaded?.by === by ? loaded?.signature[name] : undefined
  const usual = <Usual {...props} />
  return Own ? <Unbroken instead={usual}><Own {...props} /></Unbroken> : usual
}

class Unbroken extends Component<{ instead: ReactNode; children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  override render() {
    return this.state.broken ? this.props.instead : this.props.children
  }
}
