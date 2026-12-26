import { type QueryKey, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, hasStatus } from './client'
import type { Battle, Blow, CueDraft, Evening, Id, PieceState, TableView } from './contract'
import { keys } from './keys'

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
    onSuccess: (evening) => client.setQueryData(keys.evening(sessionId), evening),
  })
}

export function useResetEvening(sessionId: Id) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.delete(`/sessions/${sessionId}/evening`),
    onSuccess: () => client.setQueryData(keys.evening(sessionId), null),
  })
}

/** Runs one after the other within a scope, so that an earlier answer never overwrites a later one. */
function useCommand<Input, State>(scope: string, send: (input: Input) => Promise<State>, keyOf: (state: State) => QueryKey) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: scope },
    mutationFn: send,
    onSuccess: async (state) => {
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
    removeCue: useEveningCommand(eveningId, (cueId: Id) => api.delete<Evening>(`${path}/cues/${cueId}`)),
    note: useEveningCommand(eveningId, (text: string) => api.post(`${path}/log`, { text })),
  }
}

export function useStartBattle(evening: Evening) {
  const client = useQueryClient()
  return useMutation({
    scope: { id: `evening-${evening.id}` },
    mutationFn: (sceneId: Id) => api.post<Battle>(`/evenings/${evening.id}/battle`, { sceneId }),
    onSuccess: (battle) => {
      client.setQueryData(keys.battle(battle.id), battle)
      return client.invalidateQueries({ queryKey: keys.evening(evening.sessionId) })
    },
  })
}

export function useBattle(battleId: Id) {
  return useQuery({
    queryKey: keys.battle(battleId),
    queryFn: ({ signal }) => api.get<Battle>(`/battles/${battleId}`, { signal }),
  })
}

function useBattleCommand<Input>(battleId: Id, name: string) {
  return useCommand(
    `battle-${battleId}`,
    (input: Input) => api.post<Battle>(`/battles/${battleId}/${name}`, input),
    (battle) => keys.battle(battle.id),
  )
}

export function useBattleCommands(battleId: Id) {
  return {
    move: useBattleCommand<{ combatantId: Id; x: number; y: number }>(battleId, 'move'),
    setInitiative: useBattleCommand<{ combatantId: Id; score: number }>(battleId, 'initiative'),
    setDamage: useBattleCommand<{ combatantId: Id; track: string; level: number }>(battleId, 'damage'),
    hurt: useBattleCommand<{ track: string; blows: Blow[] }>(battleId, 'hurt'),
    setCondition: useBattleCommand<{ combatantId: Id; condition: string; on: boolean }>(battleId, 'condition'),
    setPool: useBattleCommand<{ left: number }>(battleId, 'pool'),
    join: useBattleCommand<{ personId: Id; name: string }>(battleId, 'join'),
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
        const view = JSON.parse((event as MessageEvent<string>).data) as TableView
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
