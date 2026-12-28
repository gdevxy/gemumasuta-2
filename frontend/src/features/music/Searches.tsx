import { type Provider, searchAt } from './links'
import { ProviderMark } from './ProviderMark'

const PROVIDERS: Provider[] = ['YouTube', 'Spotify']

/** Looks for the words where music is, in a tab of its own. */
export const Searches = ({ words }: { words: string }) => (
  <span className="flex shrink-0 gap-1">
    {PROVIDERS.map((provider) => (
      <a key={provider} href={searchAt(provider, words)} target="_blank" rel="noreferrer" aria-label={`Find ${words} on ${provider}`} title={`Find it on ${provider}`}
        className="grid size-11 place-items-center rounded-control bg-soft transition-colors hover:bg-soft-strong">
        <ProviderMark of={provider} />
      </a>
    ))}
  </span>
)
