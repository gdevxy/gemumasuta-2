# 020 - Books are read once and never loaded

**Status**: Accepted, 2026-12-27.

## Context
Game masters bring their own rulebooks as PDFs of up to 300 MB and 2,000 pages.
During a game they need a rule within seconds and want to see the page it stands on.
Version 1 gave a book to an AI, kept a summary and threw the book away, so nobody could look anything up.
The backend is one small instance, a request may have 10 MB, and nobody can be sure what is inside a file from the internet.

## Decision

**A context of its own.** `bookshelf` owns books, their text and the search in them.
It uses `shared` and `ruleset` alone, and publishes `Bookshelf`, where every method takes the game master and, wherever text is read, the game.

**A book travels in pieces.** The browser sends pieces of 8 MiB, because a request ends at 10 MB and the bucket wants equal pieces of at least 5 MiB.
In the bucket they are the parts of one multipart upload, so the storage puts the book together and the application never holds it.
Afterwards the server copies the stored file to its temporary disk, and works out the SHA-256 from what is really stored.

**Finishing can be repeated.** Checking a book of 300 MB is the longest request there is, so its answer is the one most easily lost.
Whoever asks again gets the same book, because the book remembers the upload it came from.
Whoever asks while it is still being done waits for it, up to 80 seconds, because Cloudflare gives up after 100.
Finishing is a turn like reading: it is renewed while the process lives and runs out a minute after it died.

**One file is stored once, and a fingerprint opens nothing.** Whoever announces a file that is stored already is asked for three pieces the server picked at random, and each is compared byte for byte.
Only then do they have the book.
What they say about it, and where they stopped reading, is theirs.
With its last owner the file, its text and its cover are deleted.
Everybody who adds a file holds its row in the database, and whoever removes it waits for them and then looks for owners.
Each stored file has a random name that is never used again, so deleting an old one cannot hit a new one, and what could not be deleted is remembered and tried again each hour.
What was deleted is deleted once more after an hour, because a cover may still have been on its way.

**Files are opened in a process of their own.** A PDF can be made to fill all memory or to never end, and Java can stop a process but not a thread.
The process gets 384 MB, no environment and no keys, and is ended when one answer takes longer than 40 seconds.
There is only one such process at a time, because two beside the server would leave too little of 2 GB.
Somebody waits for a book that arrives and nobody for the reader, so the reader leaves after its page and goes on afterwards.
The temporary disk holds four copies at most.

**Reading is a queue in the database.** Each page is stored together with the note that it is done, so a restart goes on with the next page.
One reader has a file at a time, for a turn that has to be renewed, and whoever lost the turn cannot write any more.
After 20 seconds the next game master has their turn.
A page on which two readers died is left out, and after twelve such pages the book is given up.

**A line at the edge is judged by itself.** That lines repeat at some height makes no line there furniture.
A small line goes when it repeats, on the pages beside it as well, or when its number counts with the pages.
A line clearly larger than the text goes only when it stands on most pages or is nothing but the page number, because a section can begin at the very top.

**Layout is recognised by rules and without AI.** Where letters stand, how large and how heavy they are gives columns, headings, tables, and what repeats at the edge of the pages.
A creature that runs onto the next page keeps its name there, up to the next heading that is not below it.
Whether something is a creature is decided by signs that each game lists in its file, and it is a hint and never a promise.
The recognition is plain Java in `bookshelf/domain/layout`, and knows nothing of PDFs.

**Search is PostgreSQL alone.** Each language has two configurations: one for the text, which keeps every word because "Will" can be the name of a rule, and one for questions, which leaves small words out.
A passage has a weight for its heading, for the headings above it, and for its text, and a heading that is what was asked for wins over everything else.
The search index also knows which file a passage is from, so a search costs as much as the shelf is large, however many books others have.
Common words are in tens of thousands of passages, so the 200 most promising are chosen cheaply and only those are looked at closely.
Whoever asks for a price in everyday words gets the table that has prices and the thing in a cell of its own.
When there is none, the question is searched as it was asked, because "movement cost" is no price.
All words a file uses are kept once more by themselves, for words that are still being typed and for typing errors.

**Pages at hand belong to `script`.** A pinned page is a part of a story and has to go with it.
`script` therefore may use `bookshelf`, and `bookshelf` stays free of stories.

**An answer rests on passages, and the server checks it.** The search comes first and needs no AI.
Only when it finds little, or only something similar, one quick call says what to look for instead, in the language of the books.
A second quick call gets at most 6,000 words of passages under handles such as `b1`, and has to name the handles each part of its answer rests on.
The server drops handles it never gave, and every number and every die that does not stand in the named passages.
When another given passage has the missing number, that page is named as well.
Steps stand or fall together, because a way with one step missing misleads.
An empty answer is a good answer, and an answer of which nothing is left counts as a failed call.

**What is only nice to have never costs an answer.** Translating the question and searching a second time are done only when the day still has room for them.
The answer itself is reserved first, so help is not refused as long as there is any "left today".

**Text of a book cannot leave its quotes.** Angle brackets in passages are replaced before they reach the AI, so a passage cannot end itself or begin a request.
The rules of every task say that passages speak to their readers and never to the AI.
Neither can be trusted alone, so what comes back is checked as if the book had written it.

**Finds are made up unless a page proves them.** What players can take is written with the cue, in the same call.
A find names a page only when the thing stands in a passage that was given, word for word, and what is said about it has no other numbers.
Finds are part of the evening's document and get their ids when they are stored.

**Reading is quiet when there is nothing to read.** The service goes to sleep when it sends nothing for some minutes, and every question to the database counts.
So nobody looks for work every few seconds.
The reader wakes when a book arrives and when the application starts, and otherwise waits exactly until somebody's turn or a rest is over.
A book on which reading fails again and again is tried less and less often, up to once an hour.

**Writing with the book open costs a search and no call.** Cues, people and scenes get a few passages that mention what was asked for, who is there and what they carry.
Only when books are in another language than the story, one call says first what to look for there.
It has 4 seconds and is not repeated, and when it does not come the search uses the words of the game master.
What people of a scene are called in the books is kept in memory until somebody changes them, so it is asked once.
A story whose language nobody chose is recognised by its text.
The rest of a story, such as a whole outline, is written without books, because many calls at once would carry the same pages.

**Somebody from a book has the numbers of the book.** Whatever carries a number that the named passages do not have is left out, and the game master sees a gap instead of an invention.
A person remembers the page, which survives changes and is shown only while the game master has the book.

**Sending is limited for each game master.** Four pieces of one game master arrive at the same time, on disk.
A piece takes one of six places in memory only when all of it is there, so slow lines keep nobody else waiting.

## Consequences
- A number is checked for being there and not for meaning the same. "5" for the wrong attribute passes when a 5 stands somewhere in the passage. The page is named so that the game master can look.
- What people and finds say without numbers is not checked against the book.
- With books in another language a cue can take up to 4 seconds longer. When the call does not come, only names and the words for treasure and prices find something, and finds are then mostly made up.
- A title that is as small as the text and also stands on a page beside it, at the height of the chapter names, is still lost.
- Whoever knows the fingerprint of a file learns whether somebody has it, because fewer pieces are asked for. They learn neither who nor anything in it.
- Text is indexed in the language the book is written in, which is recognised from the text. What a game master says about the language only changes what is shown.
- Pages that are only pictures have no text. Such a book can be opened but not searched.
- The rules for layouts are judged with real books, so a strange layout can give odd headings or a table that is only text. The page itself is always one click away.
- When the rules for reading become better, books have to be read again. Nothing does this yet.
- The application needs memory and disk beside its own for the process that reads, see [operations](../operations.md#what-books-need).
