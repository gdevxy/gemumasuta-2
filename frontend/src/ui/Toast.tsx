import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Button } from './Button'

const VISIBLE_FOR = 6000

export interface ToastOptions {
  undo?: () => void
  /** Called once the message is gone and undoing is no longer possible, also when the page is left. */
  settled?: () => void
}
type ShowToast = (message: string, options?: ToastOptions) => void

const ToastContext = createContext<ShowToast | null>(null)

export function useToast(): ShowToast {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast needs a ToastProvider')
  return show
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)
  const [undoable, setUndoable] = useState(false)
  const current = useRef<ToastOptions>({})
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const settle = useCallback(() => {
    clearTimeout(timer.current)
    const { settled } = current.current
    current.current = {}
    setMessage(null)
    settled?.()
  }, [])

  const show = useCallback<ShowToast>(
    (text, options = {}) => {
      settle()
      current.current = options
      setMessage(text)
      setUndoable(options.undo !== undefined)
      timer.current = setTimeout(settle, VISIBLE_FOR)
    },
    [settle],
  )

  useEffect(() => {
    window.addEventListener('pagehide', settle)
    return () => window.removeEventListener('pagehide', settle)
  }, [settle])

  const undo = () => {
    const { undo: revert } = current.current
    clearTimeout(timer.current)
    current.current = {}
    setMessage(null)
    revert?.()
  }
  const wait = () => clearTimeout(timer.current)
  const resume = () => {
    timer.current = setTimeout(settle, VISIBLE_FOR)
  }

  return (
    <ToastContext value={show}>
      {children}
      {/* Said out loud although the role says it already: without it, an open dialog hides messages from screen readers. */}
      <div role="status" aria-live="polite" className="pointer-events-none fixed right-[calc(var(--beside,0px)+var(--music-aside)+12px)] left-3 bottom-[calc(var(--toast-bottom)+var(--music-bar))] z-60 flex justify-center">
        {message !== null && (
          <div
            onPointerEnter={wait}
            onPointerLeave={resume}
            onFocus={wait}
            onBlur={resume}
            className="pointer-events-auto flex min-h-14 max-w-full animate-[rise_.25s] items-center gap-3.5 rounded-control bg-ink py-1.5 pr-1.5 pl-5 font-semibold text-ground"
          >
            <span className="py-1.5 pr-3">{message}</span>
            {undoable && (
              <Button look="go" onClick={undo}>
                Undo
              </Button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  )
}
