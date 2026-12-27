# 017 - A story owns its language

**Status**: Accepted, 2026-12-27

## Context
The writing help followed the language of the game master's own text.
That is a guess, and a short idea or a name in English tips it over.
Whoever plays in French wants the whole world in French, although the rules, the games and the instructions are in English.

## Decision
The language belongs to the story, and is stored with it.
An account keeps the game master's usual language, which is only what a new story starts with.
Changing the usual language never changes a story.
Changing the language of a story counts for what is written from then on, and nothing is translated.
Seven languages are offered: English, French, German, Italian, Spanish, Portuguese and Dutch. They are a value in `shared`.

Every instruction to the AI names the language of the story.
It also names the values that the program compares and that are never translated, such as handles, options of a sheet, moods and grounds.
A story from before has no language. Its texts are written as before, in the language of the game master's own words.

Assistants that connect see the language of each story and the usual one.
`identity` puts the usual language on the signed-in assistant, beside its name, so that `suggestion` needs no access to accounts.
A suggested new story carries the language the assistant named, or else the usual one at that moment.
Other suggestions show the language of the story they are meant for.

A request without a language keeps the one there is, so a page opened before an update never erases it.

Google's library drops references inside a schema, and with them the lists of allowed values.
References are therefore resolved before a schema goes to Google. A shape that contains itself is refused.

## Consequences
- The app's own buttons, labels and messages stay English, and so do the ready-made stories. Their copies are marked as English.
- A few sentences of the app beside written texts, such as why a secret is easily missed, stay English too. None of them is offered as a text to keep in the story.
- Another language needs a value in `Language`, the frontend's contract and flags, and the list in the description of `suggest_story`.
- Quotation marks are brought into the forms the screen recognises as speech, because German writes them differently.
- Suggestions stored before have no language, and the same request sent again across the update is still recognised.
