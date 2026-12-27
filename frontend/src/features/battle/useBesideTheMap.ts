import { hasRoom, useRoom } from '@/ui/room'

export const isBesideTheMap = () => hasRoom('lg')

/** Whether the turns stand beside the map, or below it as on a phone. */
export const useBesideTheMap = () => useRoom('lg')
