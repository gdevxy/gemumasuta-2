import type { VeilProps } from '@/faces'

/** The light of one candle. It ends before the edges, whatever the picture shows there. */
export const Veil = ({ tone, brought }: VeilProps) => <div className="candlelight grain" data-tone={tone} data-brought={brought} />
