# Stories in the game master's language

## Why

The owner usually plays in French and wants the whole world created in that language, chosen in the menu, with little flags.
Until now the writing help followed the language of the GM's own text, which is a guess, and a short idea or a name in English tips it over.

## Decisions

- The language belongs to the **story**. The menu holds the GM's **usual language**, which every new story starts with.
- Changing the usual language never changes an existing story. A story's own language can be changed in the story, and counts for what is written from then on. Nothing is translated.
- Seven languages: English, French, German, Italian, Spanish, Portuguese, Dutch. Codes `en`, `fr`, `de`, `it`, `es`, `pt`, `nl`. Each is named in itself: English, Français, Deutsch, Italiano, Español, Português, Nederlands.
- A flag never stands alone, because a flag is a country and not a language. The name always stands beside it, or is its accessible name.
- Flags are small drawings of our own (SVG). Emoji flags do not show on Windows. English has the British flag, Portuguese the Portuguese one.
- The app's own buttons and labels stay English for now. So do the ready-made stories. The screen must not promise otherwise.

## Contract

- `type Language = 'en' | 'fr' | 'de' | 'it' | 'es' | 'pt' | 'nl'`
- `Me.language: Language | null`, null until chosen. `PUT /me { name, vignette, language }`: a missing or null language keeps the one there is.
- `Campaign.language` and `CampaignCard.language: Language | null`, null for stories from before. `NewCampaign.language: Language | null`. `PUT /campaigns/{id}`: a missing or null language keeps the one there is.
- `POST /assistant/questions { game, idea, language }` and `POST /assistant/outline { game, idea, answers, language }`, where null or missing means "the language of the idea". Every other assistant call uses the language of its story.
- `SuggestionCard` and `Suggestion` carry `language: Language | null`.
- An unknown code is refused with 422 and a sentence for the GM.

## Backend

- `Language` is a value in `shared`, with its code, its name in itself and its English name for instructions.
- The account keeps it in a new column (`V150__identity_account_language.sql`), the campaign in its JSON content, where a missing one reads as null.
- `Style` tells the writer the language: every text the GM reads or says, including names of roles, skills and gear, recap and notes, whatever language the material is in. Proper names stay as they are. Rules terms are those players of that language use at the table. Everything the app reads as a value stays exactly as listed: handles, keys, sheet fields with fixed options, moods, grounds, kinds of things, test notation. Without a language the present sentence stays.
- The assistants that connect (MCP) see the language of a story and the GM's usual one, are told to write in it, and can give the language of a new story. Without one, the GM's usual language is used.
- Gemini does not receive the list of allowed grounds, because Google's library drops references in the schema. In French this would hit far more often ("eau" for "water"). It is fixed here: references are resolved before the schema goes to Google.

## Frontend

- **Menu:** an entry "I play in" with the flag and the name of the usual language. It opens the choice in place, works by keyboard and on a phone, and saves at once.
- **Nothing chosen yet:** the browser's language if it is one of the seven, otherwise English. It is a proposal and is not saved by itself.
- **New story:** the language is visible and changeable before the first question, starting with the usual one. Changing it there counts for this story only. It is kept with the plan and shown until the story is made.
- **Story:** its language can be seen and changed where its title and premise are edited. In the library a small flag marks stories whose language is not the usual one.
- **Text:** what is written in a story's language carries `lang`, so that screen readers and hyphenation follow.
- All faces of the games must show the accents of the seven languages, in capitals too.
