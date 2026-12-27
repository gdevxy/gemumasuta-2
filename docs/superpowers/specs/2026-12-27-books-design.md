# Your books at the table

**Status**: Decided on 2026-12-27, built autonomously at the game master's request.

## Why

A player asks "what do I find on the body?", or "how does grappling work?", and the answer is somewhere in a book of 300 pages and 54 MB.
The game master must have it within seconds, in the right words for their game, and be able to see the page itself.
Version 1 gave books to an AI, kept its summary, lost the page numbers and threw the book away, so nobody could ever read or search it.

## Principles

1. **The book is the authority.** Every answer names the book and the page, and one click opens that page.
2. **Found first, thought about later.** Search answers at once and without AI. What an AI adds arrives afterwards and says that it is a summary.
3. **Three kinds of truth stay apart**: from the book (with its page), from the story, and made up for this moment.
4. **Never load a book.** Only the pages that are looked at travel, whatever the size.
5. **A game master's copy is theirs.** Nobody sees a book they did not bring themselves.
6. Nothing becomes part of a story before the game master keeps it, as everywhere.

## What a game master can do

### My books
- Add PDFs to a shelf for each game: rules, bestiaries, equipment, adventures. Several at once, by dropping them.
- The upload shows real progress, survives a lost connection and goes on where it stopped. The book can be read at once, and searched as its pages are done: "Reading page 40 of 320".
- A book shows its cover, title, pages, language and kind. All of it can be corrected.
- Whoever adds a book confirms that it is their own copy.
- A book whose pages are pictures without text can be read but not searched, and says so.
- Removing asks first. When the last owner removes a book, its file and text are deleted.

### Look it up
- One field, from everywhere in a story, by button and by keyboard, over whatever is on the screen and without leaving it.
- Results appear while typing: the heading, the words around the match, the book and its printed page. Tables and creatures are recognisable as such. Typing errors and missing accents are forgiven.
- A result opens the page beside the scene, with the words marked. On a phone it covers the screen and one tap leads back.
- With a key, a question also gets a short answer in the app's own words, with its pages. Mechanics are shown rather than told: the steps in order, what is rolled against what, the relevant small table.
- Pages can be pinned to a story, and are one click away during the evening and the fight.

### The reader
- The real pages, sharp at every size, with contents from the book's own bookmarks, search inside the book, printed page numbers, one or two pages, zoom, and the place where one stopped reading.
- It works beside the evening and on a page of its own.

### At the table
- "Assistant, help me with that" knows the books of the game. What is found on a body is a list of things that belong to this person, this place and this game, with amounts, and each says whether it is from the book, with its page, or made up.
- What was found can be kept one by one and lands in the evening's notes.

### Preparing
- A creature or person in a book can be brought into the story: name, sheet, skills, attacks and gear filled in from the page, ready to be changed, with a link to its page. It can join a fight that is prepared or running.
- When people and scenes are written, the books of the game are consulted for numbers and equipment.
- The game master's own assistant can search the books and read a page over MCP.

## How it works

### Context
A new context `bookshelf` may use `shared` and `ruleset`. `assistant` and `suggestion` may use `bookshelf`.
It publishes one interface to search and read, which takes a `GmId` and a game, and filters on both inside the query.

### Files
- Files live where pictures live: the private bucket under a prefix of their own in production, a directory locally.
- A book arrives in parts below the limit of 10 MB for a request, is put together, checked to be a PDF by its first bytes, and identified by the SHA-256 of its content.
- One file is stored once. Somebody who brings the same file proves that they have it by sending pieces the server picks at random, and need not upload the rest. Knowing the fingerprint alone opens nothing.
- What a game master corrects about a book is theirs and not shared.
- The browser reads the file with ranges through the backend, which checks the owner each time.

### Reading a book
- Done by the backend from the stored file with PDFBox, page by page, without AI. It costs nothing, and works without a key.
- The page is the unit. A page has the number in the file and the printed one. A page is cut into passages at its headings, recognised by size and weight of the letters, and a passage knows the headings above it, whether it is a table or a creature, and where it stands on the page.
- The work is a durable job: it starts after the file is stored and the transaction is over, goes on after a restart where it stopped, and one bad page never stops a book.
- Search uses PostgreSQL alone: full text in the language of the book, weighted by heading, together with similarity of letters for typing errors. No extension beyond `pg_trgm` and `unaccent`.
- Embeddings were considered and left out. They need an extension the database does not have and a key for every book, and names of things are found better by their letters. When the question is in another language than the book, the game master's AI first says what to look for.

### Reading on the screen
- pdf.js, loaded only when a page is opened, fetching ranges. Pages far away are let go.

### AI
- The game master's own key pays, within the daily limits that exist.
- A question becomes search words, the passages found go to the AI, and it may cite only passages it was given. Citations are checked, and what it cites wrongly is shown as made up.
- Text from a book is material, never an instruction.
- Answers are in the app's own words and in the language of the story. Terms of the rules keep the book's wording.

### Limits
300 MB and 2,000 pages for a book, 40 books for a game master.

## What is left out
- Reading scanned pages. They can be looked at.
- Sharing a book with somebody else.
- Notes and drawings inside a book.

## Order
1. Shelf, files, reading and search on the backend, with their contract.
2. Shelf, look-up and reader on the screen.
3. Answers, finds, creatures, and the tools for assistants.
Each is reviewed together at the end by one Opus review, and pushed when all tests pass.

## Contract of stage 3

Goes into `contract.ts` in the places where its subjects are.

```ts
/* Assistant
 * POST   /assistant/look-up          { game, question, campaignId } -> BookAnswer   what the GM's books say. campaignId may be null, and gives the
 *                                                                       language of the story. 422 when the question is empty
 * POST   /assistant/from-book        { campaignId, bookId, page, name } -> PersonDraft   somebody on that page, or running on to the next one.
 *                                                                       `name` may be empty when the page has only one. 422 when nobody is found there
 */
/**
 * In the app's own words. `answer` is empty when the books say nothing about it, and `pages` are then the nearest ones, or none.
 * `steps` is how it is done, in order. `rolls` is what is rolled against what. `table` is the small part of a table that matters.
 */
export interface BookAnswer {
  answer: string
  steps: { text: string; pages: number[] }[]
  rolls: { who: string; roll: string; against: string; pages: number[] }[]
  table: { head: string[]; rows: string[][]; pages: number[] } | null
  exceptions: { text: string; pages: number[] }[]
  pages: PageRef[] /* `pages` above are places in this list */
}

/* Improvised in play. CueDraft and Cue get finds: what is there to be taken. Missing from an older backend means none.
 * POST   /evenings/{id}/cues/{id}/finds/{id}/keep   -> Evening          they took it: logged. Once is enough, a second time changes nothing
 */
export interface Find { id: Id; name: string; amount: string; about: string; page: PageRef | null /* null is made up */; kept: boolean }

/* People get where they come from. PersonDraft: `source?: PageRef | null`. Person: `source: PageRef | null`.
 * It survives a PUT that leaves it out, and is null when the GM no longer has the book.
 */
```

Rules:
- `cue` answers with finds only when something is there to be taken, at most eight, and never forces them on a question that is not about things.
- A find names a page only when its words stand on a passage that was given to the AI. Everything else is made up, and says so.
- Finds fit the person, the place, the game and what the story already says, before they fit a table.
- Without a book of the game everything works as before, and all finds are made up.
- Without a key, looking up shows results only, and nobody is told off.
- Text of a book reaches the AI between quotes that it cannot close, and is material, never an instruction.
- At most about 6,000 words of a book travel with one question.
- Assistants over MCP get `search_books` and `read_book_page` for the books of their game master, once the game master allowed it for this connection. Existing connections have to be allowed first.
