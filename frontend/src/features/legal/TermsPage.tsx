import { External, Internal, Passage, ReadingPage } from '@/app/ReadingPage'
import { LAST_CHANGED, Mail, SOURCE } from './operator'

export function TermsPage() {
  return (
    <ReadingPage title="Terms" line={LAST_CHANGED}>
      <Passage title="What this is about">
        <p>Gemumasuta is a companion for game masters. Gabriel Dinant, in Switzerland, runs it at www.gemumasuta.com, and you can reach him at <Mail />. When you use the site, these terms apply.</p>
      </Passage>
      <Passage title="Your books">
        <p>Add only your own copies of books. Do not use Gemumasuta to pass books on to others.</p>
      </Passage>
      <Passage title="What you bring">
        <p>Do nothing unlawful with Gemumasuta. Do not add or show texts, pictures or anything else that violates somebody else's rights.</p>
      </Passage>
      <Passage title="Your AI">
        <p>Gemumasuta brings no AI of its own. If you add a key or connect an assistant, you pay its provider yourself, and their terms apply to you. The daily limits here do not replace a spending limit there.</p>
        <p>An AI can be wrong. Read what it writes before you keep it.</p>
      </Passage>
      <Passage title="No guarantee">
        <p>Gemumasuta is a young project and comes without a guarantee. It can make mistakes, or be away on the evening of your game. What you write here can be lost, so keep a copy of your own of whatever you cannot do without.</p>
        <p>When it says something else than your rulebook, trust the book.</p>
      </Passage>
      <Passage title="It may change or end">
        <p>Gemumasuta can change, and so can its limits and these terms. It can also end. The date at the top says when this page was last changed.</p>
      </Passage>
      <Passage title="Your account">
        <p>You can delete your account at any time, at the end of your profile. What happens then is described under <Internal to="/privacy">Privacy</Internal>.</p>
        <p>Gabriel Dinant can also close an account, for example when it is used against these terms.</p>
      </Passage>
      <Passage title="The software">
        <p>These terms are about the site. The software behind it is free, under the GNU Affero General Public License, version 3: <External to={SOURCE}>github.com/gdevxy/gemumasuta-2</External></p>
      </Passage>
    </ReadingPage>
  )
}
