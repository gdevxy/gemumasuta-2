import { useMemo } from 'react'
import { useParams } from 'react-router'
import type { TableView } from '@/api/contract'
import { useTableStream } from '@/api/play'
import { BattleMapView, Face, tokensOfTable } from '@/battleground'
import { GamePage } from '@/ui'
import { useAwakeScreen } from './useAwakeScreen'
import './table.css'

const toggleFullScreen = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()

const Message = ({ title, children }: { title: string; children?: string }) => (
  <div role="status" className="table-message">
    <p className="font-display">{title}</p>
    {children && <p className="table-message-more">{children}</p>}
  </div>
)

const Battleground = ({ code, view, live }: { code: string; view: TableView; live: boolean }) => {
  const tokens = useMemo(() => tokensOfTable(view), [view])
  const now = view.tokens.find(({ id }) => id === view.turnOf)
  return (
    <>
      <div className="min-h-0 min-w-0">
        <BattleMapView map={view.map} label="The battleground" tokens={tokens} turnOf={view.turnOf} fit="table" areas={view.areas}
          picture={view.picture && `/api/table/${encodeURIComponent(code)}/picture?v=${view.picture}`} />
      </div>
      <footer className="table-foot">
        <p role="status" data-side={now && (now.player || now.ally ? 'player' : 'foe')} className="table-turn font-display">
          {now && <Face name={now.name} portraitId={now.portraitId} player={now.player} friend={now.player || now.ally} className="table-face" />}
          {view.turnOf === null ? 'Get ready' : now?.name}
        </p>
        {!live && <p className="table-quiet animate-[fade_.3s_3s_both]">Reconnecting</p>}
        <p className="table-round font-display">Round {view.round}</p>
      </footer>
      <p aria-hidden="true" className="table-hint">Click anywhere for full screen</p>
    </>
  )
}

/** The players' screen, read from the sofa. */
export const TablePage = () => {
  const { code = '' } = useParams()
  const { status, view } = useTableStream(code)
  useAwakeScreen()

  return (
    <GamePage game={view?.game ?? 'shadowrun-6e'}>
      <main className="table-screen" onClick={() => void toggleFullScreen()}>
        <h1 className="sr-only">The table</h1>
        {status === 'closed' && <Message title="The fight is over.">Eyes back on the story.</Message>}
        {status === 'connecting' && <Message title="Setting the table" />}
        {(status === 'live' || status === 'reconnecting') && <Battleground code={code} view={view} live={status === 'live'} />}
      </main>
    </GamePage>
  )
}
