# 018 - Assistants suggest changes

**Status**: Accepted, 2026-12-27

## Context
A game master reviewed a whole story with their assistant.
It could only suggest something new, so they typed every correction again by hand.
[005](005-ai-drafts-gm-decides.md) still holds: nothing an AI wrote becomes part of a story before the GM keeps it.

## Decision
An assistant sends a whole review with one call of `suggest_changes`.
It waits in the inbox of [012](012-assistants-come-to-us.md) like everything else, as one more kind of suggestion with the same limits.

- What is left out stays as it is. A list is replaced as a whole, or one passage of it is reworded.
- A rewording names the exact words there are and the words instead. They must be written exactly once in the named part of the story. Otherwise it is refused with an explanation, never guessed.
- Everything becomes the same thing on arrival: one text or one entry of a list, as it was and as it would be. Names, tone and numbers follow the same rules as when the GM types them.
- An assistant thinks for minutes, and the GM may write in the meantime. `read_story` and `read_session` therefore give a `readAs` with every part: a short mark for each of its fields. Whatever the assistant writes anew has to bring it back, and without it the change is refused with an explanation. A rewording needs none, because its exact words prove what was read.
- What the GM wrote between the reading and the arrival is stored as such with the change.
- The words as they were on arrival are stored with every change. When the GM opens the review, they are compared with the story as it is now.
- A text the GM wrote anew since is shown and not chosen. It is replaced only when they say so. What already says so or no longer exists is shown and cannot be kept.
- The browser sends which changes are chosen and which state of the story it showed, never the words. The server applies them to the current versions in one transaction, all of them or none.
- `suggestion` changes stories only through `Worlds` and `Scripts`, which check the version of whatever they rewrite.

Nothing can be removed, except entries of a list and values of a sheet.
Maps, opponents, pictures and evenings that were played cannot be changed either, because words beside each other do not show what happens to them.

## Consequences
- An entry of a list has no id, so a change stores a mark of every entry around it. The entry is found again by its words, or else by its place between the entries that are still there. Two changes never meet in one entry. When nobody can tell which one it is, it counts as gone.
- Marks tell which field was edited, not which entry of it. An edit of one paragraph while the assistant thinks marks every changed paragraph of a list that was sent as a whole.
- A new `Field` changes the length of the marks. An assistant that read before an update is asked to read again.
- Something new still comes with the other tools, so a review that also adds a scene is two suggestions.
- Another text in a story needs a value in `Field`, its place in `Part`, the tool and the contract, and a name in the browser.
- The words that go and come are found in the browser. The server knows only whole texts.
