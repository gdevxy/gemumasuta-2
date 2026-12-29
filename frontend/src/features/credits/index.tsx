import darkPack from '@/faces/vampire-5e/dark-pack.webp'
import { External, Internal, Passage, ReadingPage, SourceLink } from '@/app/ReadingPage'

const SRD = 'https://www.dndbeyond.com/srd'
const OFL = 'https://openfontlicense.org'
const APACHE = 'https://www.apache.org/licenses/LICENSE-2.0'
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/legalcode'

/** The wording about the first three games is prescribed by those who own them. */
export function CreditsPage() {
  return (
    <ReadingPage title="Credits">
      <Passage title="Fifth Edition">
        <p>
          This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <External to={SRD} />.
          The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <External to={CC_BY} />.
        </p>
      </Passage>
      <Passage title="Draw Steel">
        <p>
          Gemumasuta is an independent product published under the DRAW STEEL Creator License and is not affiliated with MCDM Productions, LLC.
          DRAW STEEL © 2026 MCDM Productions, LLC.
        </p>
      </Passage>
      <Passage title="Vampire: The Masquerade">
        <img src={darkPack} alt="Dark Pack" width={144} height={144} className="h-auto" />
        <p>
          Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with permission. All rights reserved.
          For more information please visit <External to="https://www.worldofdarkness.com">worldofdarkness.com</External>.
        </p>
        <p>Gemumasuta is not official World of Darkness material.</p>
      </Passage>
      <Passage title="Every game">
        <p>Gemumasuta brings no rulebooks of its own. You need the rules of your game to play it. The names of games belong to their owners.</p>
        <p>The books on your shelf are copies you own and added yourself. No other game master can open them, or learns that they are yours.</p>
        <p>The letters are Sofia Sans, M PLUS Rounded 1c, Alegreya, Alegreya Sans, Grenze, Castoro and Ibarra Real Nova by their project authors, under the SIL Open Font License, available at <External to={OFL} />.</p>
      </Passage>
      <Passage title="Assistants and accounts">
        <p>The names and marks of Google, Gemini, OpenAI, ChatGPT, Claude, GitHub and Discord belong to their owners, and only show what you are connected to.</p>
      </Passage>
      <Passage title="Showing your books">
        <p>
          Pages are shown with PDF.js by the Mozilla Foundation and its contributors, under the Apache License 2.0, available at <External to={APACHE} />.
          Its letters and decoders come with it: the Foxit fonts by the PDFium authors, the Liberation fonts under the SIL Open Font License, the character maps by Adobe, and OpenJPEG, JBIG2 and QCMS.
        </p>
        <p>Files are recognised with noble-hashes by Paul Miller, under the MIT License.</p>
      </Passage>
      <Passage title="Source">
        <p>Gemumasuta is free software under the GNU Affero General Public License, version 3. You can read its source, change it and run your own.</p>
        <p><SourceLink /></p>
      </Passage>
      <Passage title="Privacy and terms">
        <p>What is kept about you is written under <Internal to="/privacy">Privacy</Internal>, and the rules for using Gemumasuta under <Internal to="/terms">Terms</Internal>.</p>
      </Passage>
    </ReadingPage>
  )
}
