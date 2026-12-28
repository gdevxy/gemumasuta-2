import { External, Internal, Passage, Points, ReadingPage } from '@/app/ReadingPage'
import { LAST_CHANGED, Mail, SOURCE } from './operator'

/** Promises only what the application does. Whoever changes what is kept, or where it goes, changes this page too. */
export function PrivacyPage() {
  return (
    <ReadingPage title="Privacy" line={LAST_CHANGED}>
      <Passage title="In short">
        <p>Gemumasuta keeps what you write and bring, so that it is there on the evening of your game. It has no advertising and no analytics.</p>
        <p>Your stories and books go to an AI only if you bring one. You can delete your account yourself, at any time.</p>
      </Passage>
      <Passage title="Who runs it">
        <p>Gabriel Dinant, in Switzerland, runs www.gemumasuta.com, and this page is about that site. For anything about your data, write to <Mail />.</p>
        <p>You can check what is written here, because the source is public: <External to={SOURCE}>github.com/gdevxy/gemumasuta-2</External></p>
      </Passage>
      <Passage title="Signing in">
        <p>You sign in with Google, GitHub or Discord, so they know that you use Gemumasuta. Of what they send, it keeps the id they know you by, your name, and your email address if they share one.</p>
        <p>The id finds your account again. The name and address show you which account you are in. Gemumasuta never sees your password, and does not keep any access to your account there.</p>
        <p>If you choose another name, a picture or a language in your profile, those are kept too.</p>
      </Passage>
      <Passage title="What is kept">
        <Points>
          <li>Your stories, with their people, secrets, scenes and sessions, and what happened when you played.</li>
          <li>The names you enter for your players. They appear on the map, and go to your AI together with the story. The name of the character is enough, so leave out real names.</li>
          <li>The pictures you give your players. Everybody at the table sees them during a fight, so take a picture of the character, not of the person. They do not go to your AI.</li>
          <li>Pictures that you add or have painted.</li>
          <li>Your books, with their text for searching, the page where you stopped, and the pages you keep at hand.</li>
          <li>Your AI keys, and which one paints and which one writes.</li>
          <li>Which assistants you connected, when they were last used, and what they suggested until you keep or discard it.</li>
          <li>How much writing help and how many portraits you used on each day, because there are daily limits.</li>
        </Points>
        <p>All of this is there to make Gemumasuta work for you. AI keys are encrypted before they are stored. Gemumasuta does not encrypt stories and books, so whoever runs the site is able to read them.</p>
      </Passage>
      <Passage title="Your books">
        <p>Other game masters cannot open your books. When several people add exactly the same file, it is stored once for all of them. Whoever adds it later can notice that it was there already, but not whose it is.</p>
        <p>The file and its text are deleted when the last person who has it removes it.</p>
      </Passage>
      <Passage title="Your players' screen">
        <p>Your players need no account. While a fight is running, whoever has the link to its table sees the map, and the names and portraits of everybody who is not hidden, your players included. Gemumasuta does not store who looks at it.</p>
        <p>Each picture has a long, random address of its own. Whoever has that address can open the picture without signing in.</p>
      </Passage>
      <Passage title="Your own AI key">
        <p>If you add a key for Google Gemini or OpenAI, it is tried there once, and then used when you ask for help. What the help needs goes to the one you chose for that work:</p>
        <Points>
          <li>For writing, what you typed and your story, with its secrets, the names of your players and what happened in play.</li>
          <li>For anything your books can help with, the passages that fit, and sometimes the titles of your books.</li>
          <li>For a portrait, what the person looks like, their role and how they speak, and what they are in the game.</li>
        </Points>
        <p>What Google or OpenAI does with it depends on your own agreement with them.</p>
      </Passage>
      <Passage title="Music">
        <p>The music you choose for a story is kept with it: titles, names, notes and the addresses you paste. Gemumasuta keeps no music itself. It comes from YouTube, Spotify or wherever the address leads.</p>
        <p>Nothing goes to YouTube or Spotify until you press play, or open a search or an address. From then on they see what your browser tells every site: your IP address, your browser and what you play or search for. While something plays here, they also see that it plays at www.gemumasuta.com. They can recognise you if you are signed in there, and set cookies of their own. Gemumasuta has no say in what they do with it. Your players' screen plays nothing.</p>
        <p>When you ask your AI for music, your wish goes to it together with your story and the music that is there already.</p>
      </Passage>
      <Passage title="Your own assistant">
        <p>If you connect Claude or ChatGPT, it can read all your stories, with their secrets, the names of your players and what happened in play. It can search and read your books only if you allow that. What it reads goes to Anthropic, which makes Claude, or to OpenAI, which makes ChatGPT.</p>
        <p>You can change your mind about books, or end the connection, under “AI” in the menu. Both count at once.</p>
      </Passage>
      <Passage title="Where it is kept">
        <Points>
          <li>Railway runs the application and its database, with your account, your stories and the text of your books.</li>
          <li>Cloudflare delivers the site, and stores the pictures and the files of books.</li>
        </Points>
        <p>Your requests pass through both. They can see technical details such as your IP address, your browser, the address that was asked for and the time, and can keep them in logs. Cloudflare also asks your browser to tell it when a connection to the site fails.</p>
        <p>Gemumasuta itself notes in the log at Railway what went wrong, so that it can be repaired. These notes are meant to leave out your stories, your name and your keys.</p>
      </Passage>
      <Passage title="Cookies">
        <p>Gemumasuta sets two cookies, and needs both to work:</p>
        <Points>
          <li>SESSION knows that you are signed in. It comes when you begin to sign in, and ends 30 days after you last opened Gemumasuta, or when you sign out.</li>
          <li>XSRF-TOKEN keeps other sites from doing something in your name. It is also set on your players' screen, and is meant to go when the browser is closed.</li>
        </Points>
        <p>YouTube and Spotify may set their own once you play music from them. “Music” above says more.</p>
      </Passage>
      <Passage title="In your browser">
        <p>Your browser keeps some things too, so that they are still there when you reload:</p>
        <Points>
          <li>The new story you are planning, until you keep it or start over.</li>
          <li>The last things you looked up in your books, and how you like to read them.</li>
          <li>Books that are still on their way to your shelf.</li>
          <li>In an open tab, what you have not decided about yet, such as a draft for the next session, and the page you wanted to open before signing in.</li>
          <li>The number of your account, to notice when somebody else signs in.</li>
          <li>Pictures you have seen, for up to a year, and parts of books you have opened, so that they need not be loaded again.</li>
        </Points>
        <p>Signing out removes all of it, in every open tab. Only the pictures and the parts of books remain, in the cache of the browser. Clear that cache too if you share the computer.</p>
        <p>If you leave without signing out, it stays until you come back, or until somebody else signs in here. Then it is removed in the same way.</p>
      </Passage>
      <Passage title="How long it stays">
        <p>What you write and bring stays until you remove it or delete your account. Some things go by themselves:</p>
        <Points>
          <li>A portrait that you replaced, and a picture of a place that no scene uses, after a day.</li>
          <li>A book that never arrived completely, 7 days after its last part.</li>
          <li>The connection of an assistant, after 30 days without use.</li>
        </Points>
        <p>Gemumasuta sleeps when nobody uses it, and cleans up when it is awake. So it can take somewhat longer.</p>
      </Passage>
      <Passage title="Deleting your account">
        <p>“Delete account” is at the end of your profile. Your account, your ways to sign in and your connected assistants go at once, and you are signed out everywhere. Your stories, pictures, books, AI keys and daily numbers follow right after.</p>
        <p>One to two hours later, Gemumasuta looks once more for anything that was still being stored at that moment. Until then it remembers the number of your account and when it was deleted. If it is asleep, it does this when it wakes up. A file that could not be deleted is tried again every hour.</p>
        <p>This is what deleting does not reach:</p>
        <Points>
          <li>The file and the text of a book that somebody else has too.</li>
          <li>What already went to Google, OpenAI or Anthropic.</li>
          <li>The logs at Railway and Cloudflare.</li>
          <li>Pictures and parts of books that a browser has kept, and what is left in other browsers you used.</li>
        </Points>
      </Passage>
      <Passage title="When this changes">
        <p>The date at the top says when this page was last changed. The rules for using Gemumasuta are in the <Internal to="/terms">Terms</Internal>.</p>
      </Passage>
    </ReadingPage>
  )
}
