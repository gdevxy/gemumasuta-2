# 023 - Music is linked and never hosted

**Status**: Accepted, 2026-12-28

## Context
An evening at the table is almost always played to music, and it changes with the scene.
Almost all music people know belongs to somebody, so it can be neither copied nor streamed by this application.
YouTube and Spotify have nearly everything, and both offer a player for the pages of others.
An AI knows music well by name, and invents addresses without hesitation.

## Decision
A piece of music is a title, who it is by, why it fits, whether it is for the scene or for the fight, and optionally a link.
A story has pieces for any scene, and a scene has its own, at most 20 each.
They are part of the story and the scene, stored with them, and `world` publishes the value because `script` uses it too.
Whoever saves a story or a scene without saying anything about the music, such as a page opened before an update, does not change it.

- Only the GM gives a link. The AI names 4 to 6 pieces that exist and is never asked for an address. One it writes anyway is taken out.
- A piece without a link opens a search at YouTube or Spotify, in a tab of its own.
- Without a key there are searches made in the browser from the game, the place, its atmosphere and the fight.
- A link is any https address. The browser recognises those of YouTube and Spotify and builds the address of the player from the checked id alone, never from what was pasted. Every other link opens in a new tab.

The player belongs to the story and not to a page, so the music goes on while the GM moves between scenes and into the fight.
It is the provider's own player, visible and uncovered as their terms ask, in a dock with a place of its own that never lies over what is read.
It is loaded only when the GM presses play, so before that neither YouTube nor Spotify learns anything.
`www.youtube-nocookie.com` is used for YouTube. The rule for frames in `_headers` names both players and this site itself, and nothing else.

A scene with its own music, or a fight, offers it. Music never changes by itself, because a GM who is talking must not be surprised.
The players' screen has no player and no sign of one.

Reading the title or the picture of a pasted link from its provider was rejected, because it would tell them about it before anybody pressed play.
A list of ready-made addresses was rejected too, because videos disappear and nobody would notice.

## Consequences
- The names an AI gives can still be wrong. The search shows it at once, and nothing is kept without the GM.
- YouTube may show advertising, and Spotify plays only samples to people who are not signed in there. This application cannot change either.
- Some videos may not be played on other pages. The player says so, and offers to open them where they are.
- Another provider needs a case in `features/music/links.ts`, its address in `_headers`, and a word on the page about privacy.
