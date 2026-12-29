# 025 - A game is a file of blocks

**Status**: Accepted, 2026-12-29. Replaces [003](003-games-are-data-plus-rules.md).

## Context
Four games were four Java classes, and most of each class was prose, lists and sums of a few fields.
There should be many more games, also several editions of one, and nobody should have to write Java for a sum.
A game may also have to wait before anybody hears of it, or lose its permission later, and then no game master may lose a story.

## Decision
- Every game is a file, `src/main/resources/games/<family>/<edition>.yaml`. It holds the sheet, the words, the battlefield, the guidance, the signs of a creature, and what a sheet means in a fight.
- It is YAML, because the guidance is long prose. One empty line inside folded text only breaks the line, and two begin a new paragraph.
- What a sheet means is put together from a few blocks: amounts, boxes, named steps, initiative, and numbers to show. An amount adds fields to a fixed number, each whole or halved, and knows a value for an empty field, a least value, and a field that overrules it.
- There is no language for formulas. A game that needs more has a class for its `CombatProfile` only, and its file names it with `ownRules`. Fifth Edition and Draw Steel have one, for ability modifiers and the usual Stamina.
- A block is added when a second game needs what a class already does, not before.
- All files are read when the application starts. An unknown, missing or double entry, a field that is not on the sheet, or a sign that cannot be read stops the start, with the name of the file and the problem.
- A game is `HIDDEN`, `OFFERED` or `RETIRED`. A hidden game is unknown everywhere, unless `gemumasuta.games.show-hidden` is set, as it is on the machine of a developer. With a retired one nothing new begins, neither a story nor a book, and everything that exists goes on working.
- The key of a game is stored in stories, fights and books, and never changes.
- Other contexts still treat sheets as opaque and never branch on the game. `checkedAgainstRulebook` stays false until the numbers were compared with the book.

## Consequences
- A game made of what is already there needs no Java in this repository, and no other file on the server names it.
- Whatever begins something new asks `Rulesets.offered`, and everything else asks `get`. Mixing them up either lets a retired game grow or locks somebody out of their own story.
- `RecordedGamesTest` compares every game with what was written down about it, so a change that is not meant is noticed.
- Each file stands alone, although some lists are the same in two of them. When a family gets its second edition, one can see what they share.
- The server can read YAML now, and still answers in JSON only.
- The GM rolls the dice and applies the full rules, with the book. No rulebook text is stored in the repository.
