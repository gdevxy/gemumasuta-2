import { Internal, Passage, Points, ReadingPage, SourceLink } from '@/app/ReadingPage'
import { LAST_CHANGED, Mail } from './operator'

/** Promises only what the application does. Whoever changes what is kept, or where it goes, changes this page too. */
export function PrivacyPage() {
  return (
    <ReadingPage title="Privacy" line={LAST_CHANGED}>
      <Passage title="In short">
        <Points>
          <li>What you write and bring is yours. It is kept so that it is there on the evening of your game.</li>
          <li>There is no advertising and no analytics, and your data is not sold.</li>
          <li>Your stories and books go to an AI only if you connect one.</li>
          <li>You can delete your account at any time.</li>
        </Points>
      </Passage>
      <Passage title="Who runs it">
        <p>Gabriel Dinant, in Switzerland, runs www.gemumasuta.com. For anything about your data, write to <Mail />. The source is public: <SourceLink /></p>
      </Passage>
      <Passage title="What is kept">
        <Points>
          <li>Your account: your name, your email address if it is shared, and what you choose in your profile. You sign in with Google, GitHub or Discord, and Gemumasuta never sees your password. It keeps a copy of your picture there, so that you can choose it in your profile.</li>
          <li>Your work: stories, pictures, music lists, and what happened when you played.</li>
          <li>Your players: the names and pictures you enter for them. The name and picture of the character are enough, so leave out real ones.</li>
          <li>Your AI: the keys you add, the assistants you connect, and how much help you use each day.</li>
        </Points>
        <p>All of this is there only to make Gemumasuta work for you.</p>
      </Passage>
      <Passage title="Your books">
        <p>Your books are yours. They are hosted on Gemumasuta for you, and no other user can access them.</p>
      </Passage>
      <Passage title="Your players' screen">
        <p>Your players need no account. Whoever has the link to your table can see what you show there during a fight, so share it only with your players.</p>
      </Passage>
      <Passage title="Your AI">
        <p>If you add a key for Google Gemini or OpenAI, what your request needs is sent there. That can include your story, the names of your players and passages from your books.</p>
        <p>If you connect Claude or ChatGPT, it can read your stories, and your books only if you allow it. You can end the connection at any time, under “AI” in the menu.</p>
        <p>What these providers do with it depends on your own agreement with them.</p>
      </Passage>
      <Passage title="Music">
        <p>Music comes from YouTube, Spotify or wherever your link leads. Once you play or search for something, their own privacy rules apply, and they may set cookies.</p>
      </Passage>
      <Passage title="Who helps to run it">
        <p>Railway and Cloudflare host Gemumasuta and what you keep in it. Like any host, they see technical details such as your IP address, and can keep them in logs. Gemumasuta also keeps a log of errors, so that they can be repaired.</p>
      </Passage>
      <Passage title="How it is protected">
        <p>Other users cannot open your stories or books, and AI keys are encrypted. As the host of the site, Gabriel Dinant has technical access to what is stored on it.</p>
      </Passage>
      <Passage title="Cookies and your browser">
        <p>Gemumasuta sets only the cookies it needs, to keep you signed in and to keep your account safe.</p>
        <p>Your browser also keeps some of your work, so that it is still there when you reload. Signing out removes it, except for pictures and parts of books in the cache of the browser. Clear that cache too if you share the computer.</p>
      </Passage>
      <Passage title="Deleting your data">
        <p>What you keep stays until you remove it or delete your account, at the end of your profile. Deleting your account removes your stories, pictures, books and keys with it.</p>
        <p>It does not reach what was already sent to an AI, the logs of the hosts, or what a browser has kept.</p>
      </Passage>
      <Passage title="When this changes">
        <p>The date at the top says when this page was last changed. The rules for using Gemumasuta are in the <Internal to="/terms">Terms</Internal>.</p>
      </Passage>
    </ReadingPage>
  )
}
