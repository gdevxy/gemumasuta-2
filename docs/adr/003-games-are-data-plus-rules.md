# 003 - A game is data plus one rules class

**Status**: Replaced by [025](025-a-game-is-a-file-of-blocks.md), 2026-12-29. Accepted, 2026-12-25

## Context
Shadowrun Sixth World and Paranoia Perfect Edition differ in sheets, damage, turn order, vocabulary and tone.
Other games should be possible later.

## Decision
`ruleset` describes a game as a `GameSystem`, and one rules class per game says what a sheet means in a fight.
Other contexts treat sheets as opaque and never branch on the game.
`checkedAgainstRulebook` stays false until the numbers were compared with the book.

## Consequences
- Adding a game touches one context and one frontend theme.
- The GM rolls the dice and applies the full rules, with the book.
- No rulebook text is stored in the repository.
