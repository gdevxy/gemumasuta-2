# 024 - Players have a face, and keep it

**Status**: Accepted, 2026-12-28

## Context
Players were a list of names in the campaign.
A picture needs somebody to belong to, also while the GM types their name again, and an open tab from before still sends names alone.
In a fight, the people of the story are looked up by the GM's page, but players are known only to the battle, and the players' screen sees nothing else.

## Decision
- A player has an id, a name and a portrait. They stay inside the document of the campaign, because they are few and always read together.
- Campaigns stored before keep their list of names. The id of a player follows from the campaign and the place in that list, until the campaign is stored again. The names are still stored beside the players, so the version before reads them.
- A list with ids decides who plays, also without a name. A list of names finds the same players by name, and then by place.
- An open page from before sends back the list with ids untouched, beside the names it changed. Then the names are heard. The page of now always sends names that match its list.
- A portrait is given through its own address and does not move the version of the campaign, so nobody who edits it meets a conflict.
- A battle remembers which player somebody is. When a portrait changes or a player leaves, `world` says so, and `play` brings its running fights up to date. That is no step of the fight, and taking back a step keeps the portraits of now.

## Consequences
- The page holds words and portraits apart: what is typed never carries a portrait, and a portrait never carries words.
- A fight that began before players had an id keeps showing their initials.
- Pictures of players count among the pictures of people, in their number and in the room of the account.
