import { useNavigate } from 'react-router'
import type { GameKey, Sample } from '@/api/contract'
import { useCopySample, useSamples } from '@/api/samples'
import { LanguageFlag } from '@/language'
import { faceOf } from '@/faces'
import { classes, ErrorNote, GameFace, GameRibbon, PictureCard, SceneArt } from '@/ui'

export function Samples({ game, compact }: { game: GameKey | null; compact: boolean }) {
  const samples = useSamples()
  const copySample = useCopySample()
  const navigate = useNavigate()
  const shown = samples.data?.filter((sample) => game === null || sample.game === game) ?? []

  const open = (sample: Sample) => copySample.mutate(sample.key, { onSuccess: ({ sessionId }) => navigate(`/sessions/${sessionId}`) })

  if (samples.isError) return <ErrorNote error={samples.error} title="The ready-made stories didn't load" onRetry={() => void samples.refetch()} className="mt-14" />
  if (shown.length === 0) return null
  return (
    <section className="mt-14">
      <h2 className="font-display text-title">Ready to play</h2>
      <p className="mt-1 mb-5 text-mute">Complete stories. Opening one gives you your own copy to change.</p>
      {copySample.isError && <ErrorNote error={copySample.error} className="mb-4" />}
      <div className={classes('grid gap-2.5', compact ? 'grid-cols-[repeat(auto-fill,minmax(min(100%,310px),1fr))]' : 'sm:grid-cols-2')}>
        {shown.map((sample) => {
          const opening = copySample.isPending && copySample.variables === sample.key
          return (
            <GameFace key={sample.key} game={sample.game} className={classes('grid', !compact && 'sm:only:col-span-2')}>
              <PictureCard
                onOpen={() => copySample.isPending || open(sample)}
                art={<SceneArt size="medium" lazy mood={faceOf(sample.game).work} seed={sample.key} />}
                ribbon={<GameRibbon game={sample.game} />}
                title={sample.title}
                className={compact ? 'min-h-[272px]' : 'min-h-[340px]'}
              >
                <div className="mt-1.5 flex items-end justify-between gap-4">
                  <p>{opening ? 'Making your copy' : sample.line}</p>
                  <LanguageFlag language={sample.language} />
                </div>
              </PictureCard>
            </GameFace>
          )
        })}
      </div>
    </section>
  )
}
