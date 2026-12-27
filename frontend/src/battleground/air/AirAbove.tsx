import { useEffect, useRef } from 'react'
import type { BattleMap } from '@/api/contract'
import { hang } from './hang'
import { AirLayer } from './layer'
import { sceneOf } from './scene'
import { airOf, calm } from './weather'

interface Props { map: BattleMap; era: 'modern' | 'fantastic'; players: boolean; /** The floors are a picture, and nobody here knows what it shows. */ pictured: boolean }

/** Weather, mist, embers and dust between the painted ground and the people on it. */
export const AirAbove = ({ map, era, players, pictured }: Props) => {
  const sheet = useRef<HTMLDivElement>(null)
  const above = useRef<ReturnType<typeof hang> | null>(null)
  const place = JSON.stringify({ ...map, pieces: map.pieces.map((piece) => ({ ...piece, note: '' })), rooms: map.rooms.map((room) => ({ ...room, name: '' })) })
  useEffect(() => {
    if (!sheet.current) return
    const hung = above.current = hang(sheet.current, () => new AirLayer())
    return () => { above.current = null; hung.takeDown() }
  }, [])
  useEffect(() => {
    const wanted = JSON.parse(place) as BattleMap
    above.current?.show(sceneOf(wanted, pictured ? calm(wanted.pieces, 'hearth') : airOf(wanted, era), players))
  }, [place, era, players, pictured])
  return <div ref={sheet} className="map-layer map-air" aria-hidden="true" />
}
