import { type KeyboardEvent, type PointerEvent, type ReactNode, useMemo, useRef, useState } from 'react'
import type { Fight, Id, Player } from '@/api/contract'
import { centreOf, conditionOf, labelSizeForDesk, type MapToken, modelOf, placeLabels, Scenery, SQUARE, Token } from '@/battleground'
import { between, type Cell, draw, growBy, insideMap, type Item, moveBy, type SpaceOf, type Tool } from './map'

type Drag = { from: Cell; to: Cell } & ({ mode: 'draw'; tool: Exclude<Tool, 'MOVE'> } | { mode: 'move' | 'grow'; item: Item })

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

const isSame = (one: Item | null, other: Item) => one?.type === other.type && one.index === other.index

function applyDrag(fight: Fight, drag: Drag, spaceOf: SpaceOf): Fight {
  const { from, to } = drag
  if (drag.mode === 'draw') return draw(fight, drag.tool, between(from, to))
  if (drag.mode === 'grow') return growBy(fight, drag.item, to.x - from.x, to.y - from.y)
  return moveBy(fight, drag.item, to.x - from.x, to.y - from.y, spaceOf)
}

export function MapBoard({
  fight: stored,
  players,
  portraitOf,
  spaceOf,
  picture,
  tool,
  selected,
  onSelect,
  onDraw,
  onChange,
  onRemove,
}: {
  fight: Fight
  players: Pick<Player, 'name' | 'portraitId'>[]
  portraitOf: (personId: Id) => Id | null
  spaceOf: SpaceOf
  picture: string | null
  tool: Tool
  selected: Item | null
  onSelect: (item: Item | null) => void
  onDraw: (fight: Fight) => void
  onChange: (fight: Fight) => void
  onRemove: (item: Item) => void
}) {
  const board = useRef<SVGSVGElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const fight = drag ? applyDrag(stored, drag, spaceOf) : stored
  const { map, foes, playerSpots } = fight

  const cellAt = (event: PointerEvent): Cell => {
    const matrix = board.current?.getScreenCTM()
    if (!matrix) return { x: 0, y: 0 }
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    return insideMap(map, { x: Math.floor(x), y: Math.floor(y) })
  }

  const start = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return
    const cell = cellAt(event)
    const target = event.target as Element
    const grown = target.closest('[data-grow]') && selected
    const held = target.closest<SVGElement>('[data-item]')?.dataset.item?.split(':')
    event.currentTarget.setPointerCapture(event.pointerId)
    if (grown) return setDrag({ mode: 'grow', item: grown, from: cell, to: cell })
    if (tool !== 'MOVE') return setDrag({ mode: 'draw', tool, from: cell, to: cell })
    if (!held) return onSelect(null)
    const item = { type: held[0], index: Number(held[1]) } as Item
    onSelect(item)
    if (item.type === 'room' && !isSame(selected, item)) return
    setDrag({ mode: 'move', item, from: cell, to: cell })
  }
  const go = (event: PointerEvent) => {
    if (!drag) return
    const to = cellAt(event)
    if (to.x !== drag.to.x || to.y !== drag.to.y) setDrag({ ...drag, to })
  }
  const drop = (event: PointerEvent) => {
    if (!drag) return
    const to = cellAt(event)
    const dropped = applyDrag(stored, { ...drag, to }, spaceOf)
    setDrag(null)
    if (drag.mode === 'draw') return onDraw(dropped)
    if (drag.from.x !== to.x || drag.from.y !== to.y) onChange(dropped)
  }

  const onKey = (item: Item) => (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key]
    if (arrow) {
      event.preventDefault()
      const [x, y] = arrow
      onChange(event.shiftKey && (item.type === 'piece' || item.type === 'room') ? growBy(stored, item, x, y) : moveBy(stored, item, x, y, spaceOf))
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      onRemove(item)
    }
  }

  const itemProps = (item: Item, name: string, { x, y }: Cell) => ({
    'data-item': `${item.type}:${item.index}`,
    role: 'button',
    tabIndex: 0,
    'aria-label': `${name}, column ${x + 1}, row ${y + 1}. Arrow keys move it`,
    'aria-pressed': isSame(selected, item),
    onFocus: () => tool === 'MOVE' && onSelect(item),
    onKeyDown: onKey(item),
    className: 'cursor-grab outline-none active:cursor-grabbing',
  })

  const selectedBlock = selected?.type === 'piece' ? map.pieces[selected.index] : selected?.type === 'room' ? map.rooms[selected.index] : undefined
  const tokens = [
    ...playerSpots.map((spot, index) => ({ item: { type: 'spot', index } as Item, token: standing(`spot:${index}`, players[index]?.name || `Player ${index + 1}`, spot, true, players[index]?.portraitId ?? null, 1) })),
    ...foes.map((foe, index) => ({ item: { type: 'foe', index } as Item, token: standing(`foe:${index}`, foe.name, foe, false, portraitOf(foe.personId), spaceOf(foe.personId)) })),
  ]

  return (
    <div className="map-frame" data-fit="build" style={{ '--map-columns': map.width, '--map-rows': map.height } as React.CSSProperties}>
      <div className="map-sheet">
        <Scenery map={map} picture={picture} crowd={tokens.map(({ token }) => token)} />
        <svg
          ref={board}
          role="group"
          aria-label={`Map, ${map.width} by ${map.height} squares`}
          viewBox={`0 0 ${map.width} ${map.height}`}
          onPointerDown={start}
          onPointerMove={go}
          onPointerUp={drop}
          onPointerCancel={() => setDrag(null)}
          className={`map-layer touch-none select-none ${tool === 'MOVE' ? '' : 'cursor-crosshair [&_*]:cursor-crosshair!'}`}
        >
          {map.rooms.map((room, index) => (
            <g key={index} {...itemProps({ type: 'room', index }, `${room.name || 'Room'}, ${room.w} by ${room.h}`, room)}>
              <rect x={room.x} y={room.y} width={room.w} height={room.h} fill="transparent" />
            </g>
          ))}
          {map.pieces.map((piece, index) => (
            <g key={index} {...itemProps({ type: 'piece', index }, [`${modelOf(piece).name}, ${piece.w} by ${piece.h}`, conditionOf(piece)].filter(Boolean).join(', '), piece)}>
              <rect x={piece.x} y={piece.y} width={piece.w} height={piece.h} fill="transparent" />
            </g>
          ))}
          {tokens.map(({ item, token }) => (
            <g key={token.id} {...itemProps(item, token.name, token)}>
              <g transform={`scale(${1 / SQUARE})`} aria-hidden="true">
                <Token token={token} at={centreOf(token)} clipId={`build-${token.id}`} hasTurn={false} selected={isSame(selected, item)} dragging={false} interactive={false} />
              </g>
              <rect x={token.x} y={token.y} width={token.space} height={token.space} fill="transparent" />
            </g>
          ))}
          <Names tokens={tokens.map(({ token }) => token)} map={map} />
          {selectedBlock && (
            <Outline {...selectedBlock}>
              <g data-grow className="cursor-nwse-resize">
                <circle cx={selectedBlock.x + selectedBlock.w} cy={selectedBlock.y + selectedBlock.h} r={0.75} fill="transparent" />
                <circle cx={selectedBlock.x + selectedBlock.w} cy={selectedBlock.y + selectedBlock.h} r={0.26} fill="var(--focus)" stroke="var(--sheet)" strokeWidth={0.07} />
              </g>
            </Outline>
          )}
        </svg>
      </div>
    </div>
  )
}

const standing = (id: string, name: string, { x, y }: Cell, player: boolean, portraitId: Id | null, space: number): MapToken =>
  ({ id, name, x, y, player, portraitId, condition: 'UNHURT', hidden: false, space })

function Names({ tokens, map }: { tokens: MapToken[]; map: Fight['map'] }) {
  const size = labelSizeForDesk(map)
  const labels = useMemo(() => [...placeLabels(tokens.map(({ id, name, x, y, space }) => ({ id, text: name, x, y, space })), size, map)], [tokens, size, map])
  return (
    <g className="map-labels" fontSize={size} transform={`scale(${1 / SQUARE})`} aria-hidden="true">
      {labels.map(([id, { text, at }]) => <text key={id} x={at.x} y={at.y}>{text}</text>)}
    </g>
  )
}

function Outline({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children: ReactNode }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="var(--focus)" strokeWidth={0.1} pointerEvents="none" />
      {children}
    </g>
  )
}
