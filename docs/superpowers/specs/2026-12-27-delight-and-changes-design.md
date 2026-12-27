# Changes from an assistant, a face for Gemumasuta, and living places

**Status**: Decided on 2026-12-27, built autonomously at the game master's request.

## Why

A game master reviewed a story with Claude, and then had to copy every correction into Gemumasuta by hand.
The screens are correct but raw: everything has the same weight, nothing shows whose product this is, and the places stand still.

## 1. Changes to what exists

An assistant can suggest changes to a story, not only additions.
[005](../../adr/005-ai-drafts-gm-decides.md) holds: a change waits until the game master keeps it, and keeping a whole review takes one click.
Writing directly into the story was considered and turned down, because a wrong correction would be found at the table.

- One new tool, `suggest_changes`, takes one story and many changes, so that a whole review is one suggestion.
- It can change the head of the story, people, secrets, the head of a session, and scenes with the words of their fight.
- A change names what it is about by id, and holds only the fields that become different.
- For corrections inside a long text there is also a rewording: the exact words now, and the words instead. The words must occur exactly once.
- It cannot change maps, opponents, pictures or what was played, and it cannot remove a person, secret, session or scene.
- What does not fit is refused with an explanation, as for every suggestion.
- Each change remembers the text it was written against. When the game master changed that text since, the change says so and is left out unless they choose it.
- Keeping writes only the chosen fields into the current version, so nothing else the game master wrote is lost.
- The page shows what goes and what comes, word by word, grouped by person, scene and session. Everything is chosen at first, and each change can be left out.

## 2. A face

- The mark of the previous repository, half dragon and half circuit, becomes a vector drawing that takes its colours from the page.
- It stands at the top left of every page and leads to the stories.
- While the application loads for the first time, the mark fills the screen and comes alive. It never makes anybody wait longer than loading takes, apart from the moment needed to leave gracefully.

## 3. My AI and the menu

- Gemini, OpenAI, Claude and ChatGPT are recognised by their marks.
- A key is a lock and its last letters. What is connected has a colour that says so, never colour alone.
- Everything that has to be typed elsewhere has its own copy button, which answers in place.
- The language moves into the profile. The menu shows its flag at the right of "My profile".

## 4. Living places

- Painted maps gain reflections of their surroundings, wet floors that mirror, contact shadows, light through leaves, skin, cloth and wax, light that hangs in the air, and one colour grade for each game.
- Rain, snow, embers, dust, mist and fireflies fall or rise where the place asks for them, on maps and behind pages.
- [014](../../adr/014-maps-are-painted-in-the-browser.md) holds: the still picture is painted once, and what moves is cheap and lies above it.
- Words stay readable, nothing moves for those who ask for less motion, and nothing is computed in a hidden tab.
- Paranoia keeps its flat, loud face.

## 5. Every other screen

Each screen is looked at as a game master would, for what helps to find, understand and trust it at a glance.
