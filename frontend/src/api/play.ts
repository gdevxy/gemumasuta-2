import { type QueryClient, type QueryKey, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, hasStatus, noneWhenUnknown } from './client'
import type { Area, Battle, Blow, Combatant, CueDraft, Evening, Id, LastPlayed, PieceState, Side, TableView } from './contract'
import { keys } from './keys'

type Older<T, Added extends keyof T> = Omit<T, Added> & Partial<Pick<T, Added>>

/** The frontend goes live some minutes before a backend that knows about sides, areas and undoing. */
const completed = ({ combatants, areas = [], undo = null, ...battle }: Older<Battle, 'areas' | 'undo'>): Battle => ({
  ...battle, areas, undo,
  combatants: combatants.map((one: Older<Combatant, 'side'>) => ({ ...one, side: one.side ?? (one.personId === null ? 'PLAYERS' : 'FOES') })),
})

/** Empty from a backend that never took note. */
export function useLastPlayed() {
  return useQuery({
    queryKey: keys.lastPlayed,
    queryFn: ({ signal }) => api.get<LastPlayed[]>('/evenings', { signal }).catch(noneWhenUnknown),
  })
}

/** Forgotten and not read again, because nothing shows it while somebody plays. */
const forgetLastPlayed = (client: QueryClient) => client.removeQueries({ queryKey: keys.lastPlayed })

/** null when the evening was never started. */
export function useEvening(sessionId: Id) {
  return useQuery({
    queryKey: keys.evening(sessionId),
    queryFn: ({ signal }) =>
      api.get<Evening>(`/sessions/${sessionId}/evening`, { signal }).catch((error: unknown) => {
        if (hasStatus(error, 404)) return null
        throw error
      }),
  })
}

export function useStartEvening(sessionId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<Evening>(`/sessions/${sessionId}/evening`),
    onSuccess: (evening) => {
      forgetLastPlayed(client)
      client.setQueryData(keys.evening(sessionId), evening)
    },
  })
}

export function useResetEvening(sessionId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.delete(`/sessions/${sessionId}/evening`),
    onSuccess: () => {
      forgetLastPlayed(client)
      client.setQueryData(keys.evening(sessionId), null)
    },
  })
}

/** Runs one after the other within a scope, so that an earlier answer never overwrites a later one. */
function useCommand<Input, State>(scope: string, send: (input: Input) => Promise<State>, keyOf: (state: State) => QueryKey) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: scope },
    mutationFn: send,
    onSuccess: async (state) => {
      forgetLastPlayed(client)
      await client.cancelQueries({ queryKey: keyOf(state) })
      client.setQueryData(keyOf(state), state)
    },
  })
}

function useEveningCommand<Input>(eveningId: Id, send: (input: Input) => Promise<Evening>) {
  return useCommand(`evening-${eveningId}`, send, (evening) => keys.evening(evening.sessionId))
}

export function useEveningCommands(eveningId: Id) {
  const path = `/evenings/${eveningId}`
  return {
    enterScene: useEveningCommand(eveningId, (sceneId: Id) => api.post(`${path}/scene`, { sceneId })),
    read: useEveningCommand(eveningId, (reading: { sceneId: Id; upTo: number }) => api.post(`${path}/reading`, reading)),
    setHour: useEveningCommand(eveningId, (hour: number) => api.post(`${path}/hour`, { hour })),
    setLearned: useEveningCommand(eveningId, (secret: { secretId: Id; learned: boolean }) =>
      api.post(`${path}/learned`, secret),
    ),
    addCue: useEveningCommand(eveningId, (cue: { sceneId: Id; cue: CueDraft }) => api.post(`${path}/cues`, cue)),
    keepCue: useEveningCommand(eveningId, (cueId: Id) => api.post(`${path}/cues/${cueId}/keep`)),
    keepFind: useEveningCommand(eveningId, ({ cueId, findId }: { cueId: Id; findId: Id }) => api.post(`${path}/cues/${cueId}/finds/${findId}/keep`)),
    removeCue: useEveningCommand(eveningId, (cueId: Id) => api.delete<Evening>(`${path}/cues/${cueId}`)),
    note: useEveningCommand(eveningId, (text: string) => api.post(`${path}/log`, { text })),
  }
}

export function useStartBattle(evening: Evening) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `evening-${evening.id}` },
    mutationFn: (sceneId: Id) => api.post<Battle>(`/evenings/${evening.id}/battle`, { sceneId }).then(completed),
    onSuccess: (battle) => {
      client.setQueryData(keys.battle(battle.id), battle)
      return client.invalidateQueries({ queryKey: keys.evening(evening.sessionId) })
    },
  })
}

export function useBattle(battleId: Id) {
  return useQuery({
    queryKey: keys.battle(battleId),
    queryFn: ({ signal }) => api.get<Battle>(`/battles/${battleId}`, { signal }).then(completed),
  })
}

function useBattleCommand<Input>(battleId: Id, name: string) {
  return useCommand(
    `battle-${battleId}`,
    (input: Input) => api.post<Battle>(`/battles/${battleId}/${name}`, input).then(completed),
    (battle) => keys.battle(battle.id),
  )
}

/** Another device may have done something since. Then the fight is read again. */
function useUndo(battleId: Id) {
  const client = useQueryClient()
  return useCommand(
    `battle-${battleId}`,
    (step: { what: string }) => api.post<Battle>(`/battles/${battleId}/undo`, step).then(completed).catch(async (error: unknown) => {
      if (hasStatus(error, 409)) await client.invalidateQueries({ queryKey: keys.battle(battleId) })
      throw error
    }),
    (battle) => keys.battle(battle.id),
  )
}

export function useBattleCommands(battleId: Id) {
  return {
    move: useBattleCommand<{ combatantId: Id; x: number; y: number }>(battleId, 'move'),
    setInitiative: useBattleCommand<{ combatantId: Id; score: number }>(battleId, 'initiative'),
    setDamage: useBattleCommand<{ combatantId: Id; track: string; level: number }>(battleId, 'damage'),
    hurt: useBattleCommand<{ track: string; blows: Blow[]; area: boolean; grave?: boolean; spent?: boolean }>(battleId, 'hurt'),
    setCondition: useBattleCommand<{ combatantId: Id; condition: string; on: boolean }>(battleId, 'condition'),
    setPool: useBattleCommand<{ left: number }>(battleId, 'pool'),
    join: useBattleCommand<{ personId: Id; name: string; side: Side }>(battleId, 'join'),
    takeSide: useBattleCommand<{ combatantId: Id; side: Side }>(battleId, 'side'),
    lay: useBattleCommand<Omit<Area, 'id'> & { id: Id | null }>(battleId, 'area'),
    lift: useBattleCommand<{ areaId: Id }>(battleId, 'lift'),
    undo: useUndo(battleId),
    leave: useBattleCommand<{ combatantId: Id }>(battleId, 'leave'),
    setOut: useBattleCommand<{ combatantId: Id; out: boolean }>(battleId, 'out'),
    setHidden: useBattleCommand<{ combatantId: Id; hidden: boolean }>(battleId, 'hide'),
    changeThing: useBattleCommand<{ index: number; state: PieceState | null }>(battleId, 'thing'),
    setUnexplored: useBattleCommand<{ index: number; unexplored: boolean }>(battleId, 'room'),
    turn: useBattleCommand<{ combatantId?: Id }>(battleId, 'turn'),
    end: useCommand(
      `battle-${battleId}`,
      (ending: string) => api.post<Evening>(`/battles/${battleId}/end`, { ending }),
      (evening) => keys.evening(evening.sessionId),
    ),
  }
}

export type TableState =
  | { status: 'connecting' | 'closed'; view: TableView | null }
  | { status: 'live' | 'reconnecting'; view: TableView }

const RETRY_AFTER = 2_000

const CONNECTING: TableState = { status: 'connecting', view: null }

/** What the players' screen shows, kept up to date by the server. */
export function useTableStream(code: string): TableState {
  const [state, setState] = useState<{ code: string; table: TableState }>({ code, table: CONNECTING })

  useEffect(() => {
    const show = (next: (table: TableState) => TableState) =>
      setState((current) => ({ code, table: next(current.code === code ? current.table : CONNECTING) }))
    const path = `/table/${encodeURIComponent(code)}`
    const over = new AbortController()
    let stream: EventSource
    let retry: ReturnType<typeof setTimeout>
    const close = () => {
      stream.close()
      show(({ view }) => ({ status: 'closed', view }))
    }
    const openAgain = () => {
      clearTimeout(retry)
      retry = setTimeout(() => {
        api.get<TableView>(path, { signal: over.signal }).then(open, (error: unknown) => {
          if (over.signal.aborted) return
          if (hasStatus(error, 404)) close()
          else openAgain()
        })
      }, RETRY_AFTER)
    }
    const open = () => {
      if (over.signal.aborted) return
      stream = new EventSource(`/api${path}/stream`)
      stream.addEventListener('table', (event) => {
        const { areas = [], ...known } = JSON.parse((event as MessageEvent<string>).data) as Older<TableView, 'areas'>
        const view = { ...known, areas }
        show(() => ({ status: 'live', view }))
      })
      stream.addEventListener('closed', close)
      stream.addEventListener('error', () => {
        show((table) => (table.status === 'live' ? { status: 'reconnecting', view: table.view } : table))
        // A browser gives up for good when it gets an error page, as it does while a new version starts.
        if (stream.readyState === EventSource.CLOSED) openAgain()
      })
    }
    open()
    return () => {
      over.abort()
      clearTimeout(retry)
      stream.close()
    }
  }, [code])

  return state.code === code ? state.table : CONNECTING
}
