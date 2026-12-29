import type { Game, GameKey } from '@/api/contract'
import { faceOf } from '@/faces'
import { GameEmblem, GameFace, PictureCard, SceneArt } from '@/ui'

export function ChooseGame({ games, onChoose }: { games: Game[]; onChoose: (game: GameKey) => void }) {
  return (
    <main className="gutter flex flex-1 flex-col pt-8 pb-10">
      <h1 className="font-display text-hero">What are you playing?</h1>
      <div className="mt-7 grid flex-1 gap-2.5 md:grid-cols-2">
        {games.map((game) => (
          <GameFace key={game.key} game={game.key} className="grid md:last:odd:col-span-2">
            <PictureCard
              onOpen={() => onChoose(game.key)}
              art={<SceneArt size="medium" mood={faceOf(game.key).front} />}
              ribbon={<GameEmblem game={game.key} className="size-14 drop-shadow-[0_2px_6px_rgb(0_0_0/.45)] sm:size-18" />}
              title={game.name}
              titleClass="text-[clamp(32px,3.6vw,56px)]"
              className="min-h-[clamp(280px,42vh,640px)]"
            >
              <p className="mt-2 max-w-[520px] text-[19px] leading-snug">{game.setting}</p>
            </PictureCard>
          </GameFace>
        ))}
      </div>
    </main>
  )
}
