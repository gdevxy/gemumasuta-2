import type { BattleMap, Room } from '@/api/contract'
import { drawnBox, SQUARE, type Standing } from './geometry'
import { labelSizeForDesk } from './labels'
import { Ground } from './Ground'

export const Floor = ({ room, id }: { room: Room; id: string }) => {
  const box = drawnBox(room)
  return <svg {...box} viewBox={`0 0 ${box.width} ${box.height}`}>
    <Ground map={{ width: room.w, height: room.h, ground: room.ground }} id={id} indoors />
  </svg>
}

/** Drawn over the floor, also over a picture, because it changes what people can do there. */
export const Platform = ({ room }: { room: Room }) => {
  const { x, y, width, height } = drawnBox(room)
  return <g className="map-platform">
    <rect x={x + 3} y={y + 3} width={width - 6} height={height - 6} rx="2" className="map-platform-edge" />
    <path d={`M${x} ${y + height}h${width}M${x + width} ${y}v${height}`} className="map-platform-drop" />
  </g>
}

/** Players see where it is dark. The game master sees through it. */
export const Darkness = ({ map, id, players }: { map: BattleMap; id: string; players: boolean }) => {
  const dark = map.rooms.filter(({ unexplored }) => unexplored)
  if (dark.length === 0) return null
  return <g>
    <defs>
      <pattern id={`${id}-veil`} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="16" height="16" className="map-veil" /><path d="M0 0v16" className="map-veil-line" />
      </pattern>
    </defs>
    {dark.map((room, index) => <rect key={index} {...drawnBox(room)} className={players ? 'map-dark' : 'map-veiled'} fill={players ? undefined : `url(#${id}-veil)`} />)}
  </g>
}

/** A name gives way to whoever stands on it, and to the names around them. */
const isCrowded = ({ x, y, name }: Room, size: number, crowd: Standing[]) => {
  const long = (name.length * size * 0.52) / SQUARE
  return crowd.some((one) => one.x < x + long + 0.6 && one.x + (one.space ?? 1) > x - 0.6 && one.y < y + 2 && one.y + (one.space ?? 1) > y - 0.6)
}

export const RoomNames = ({ map, crowd, size = labelSizeForDesk(map) }: { map: BattleMap; crowd: Standing[]; size?: number }) => <g className="map-room-names" fontSize={size} aria-hidden="true">
  {map.rooms.map((room, index) => room.name && !isCrowded(room, size, crowd) && <text key={index} x={room.x * SQUARE + 8} y={room.y * SQUARE + size + 3}>{room.name}</text>)}
</g>
