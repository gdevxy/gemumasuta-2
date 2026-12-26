import { memo, useId, useMemo } from 'react'
import type { BattleMap, Piece } from '@/api/contract'
import { Region, SQUARE } from './geometry'
import { Ground } from './Ground'
import { Lighting } from './Lighting'
import { Darkness, Floor, Platform } from './Rooms'
import { Door, Fence, isSetIn, Walls, Water, Window } from './Structure'
import { shadowOf, ThingView } from './Things'

interface Props {
  map: BattleMap
  /** The address of a picture that takes the place of the drawn floors. */
  picture?: string | null
  players?: boolean
}

const POOLS = [null, 'LAVA', 'CHASM'] as const

const isStanding = ({ state }: Piece) => state !== 'BROKEN'

/** The filters and shades shared by everything on the map. */
export const Shades = ({ id }: { id: string }) => <defs>
  <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset=".45" stopColor="#fff" stopOpacity="0" />
    <stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".34" />
  </linearGradient>
  <radialGradient id={`${id}-scorch`}>
    <stop offset=".3" className="map-scorch-stop" stopOpacity=".85" /><stop offset="1" className="map-scorch-stop" stopOpacity="0" />
  </radialGradient>
  <filter id={`${id}-soft`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="6" /></filter>
</defs>

/** The still part of a map. Drawn on its own, so that moving a token never repaints it. */
export const Terrain = memo(function Terrain({ map, picture = null, players = false }: Props) {
  const id = useId()
  const { pieces, rooms } = map
  const { pools, walls, things, shadows } = useMemo(() => {
    const openings = Region.of(pieces.filter(({ kind }) => kind === 'DOOR')).with(Region.of(pieces.filter(isSetIn)))
    const holes = Region.of(pieces.filter((piece) => piece.kind === 'WALL' && !isSetIn(piece) && !isStanding(piece)))
    const solid = Region.of(pieces.filter((piece) => piece.kind === 'WALL' && !isSetIn(piece))).without(openings).without(holes)
    const loose = pieces.filter(({ kind }) => kind === 'COVER' || kind === 'VEHICLE')
    return {
      pools: POOLS.map((thing) => ({ thing, region: Region.of(pieces.filter((piece) => piece.kind === 'WATER' && piece.thing === thing)) })),
      walls: solid,
      things: [...loose.filter(({ state }) => state === 'BROKEN'), ...loose.filter(({ state }) => state !== 'BROKEN')],
      shadows: { low: loose.map(shadowOf).join(''), high: solid.fill },
    }
  }, [pieces])
  const size = { width: map.width * SQUARE, height: map.height * SQUARE }
  const holes = pieces.filter((piece) => piece.kind === 'WALL' && !isSetIn(piece) && !isStanding(piece))

  return <svg viewBox={`0 0 ${size.width} ${size.height}`} className="map-layer map-terrain" aria-hidden="true">
    <Shades id={id} />
    {picture
      ? <image href={picture} {...size} preserveAspectRatio="none" />
      : <>
        <Ground map={map} id={id} />
        {rooms.map((room, index) => <Floor key={index} room={room} id={`${id}-${index}`} />)}
      </>}
    {rooms.map((room, index) => room.raised && <Platform key={index} room={room} />)}
    {pools.map(({ thing, region }) => <g key={thing} data-pool={thing}><Water region={region} id={`${id}-${thing}`} /></g>)}
    <g className="map-shadow" filter={`url(#${id}-soft)`}>
      <path d={shadows.high} transform="translate(9 13)" /><path d={shadows.high} className="map-shadow-foot" />
      <path d={shadows.low} transform="translate(6 9)" />
    </g>
    {holes.map((piece, index) => <ThingView key={index} piece={{ ...piece, kind: 'COVER', thing: 'RUBBLE' }} map={map} id={id} />)}
    {things.map((piece, index) => <ThingView key={index} piece={piece} map={map} id={id} />)}
    <Walls region={walls} id={id} />
    {pieces.map((piece, index) => piece.thing === 'WINDOW' && <Window key={index} piece={piece} walls={walls} />)}
    {pieces.map((piece, index) => (piece.thing === 'FENCE' || piece.thing === 'PALISADE') && <Fence key={index} piece={piece} walls={walls} />)}
    {pieces.map((piece, index) => piece.kind === 'DOOR' && <Door key={index} piece={piece} walls={walls} />)}
    <Lighting map={map} id={id} />
    <Darkness map={map} id={id} players={players} />
  </svg>
})
