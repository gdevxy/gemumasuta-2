# Living stories: design and plan

The user asked for eleven improvements and for autonomous delivery to production.
This is the design they are built from, with the calls that were made on the way.

## Global constraints

- `CLAUDE.md`, `docs/architecture/overview.md` and `docs/product/vision.md` hold.
- The frontend and the backend are deployed separately. A new frontend works with an older backend, and an old open tab with the new backend. New fields are optional in `contract.ts`.
- Nobody reads less than before: stored JSON without a new field is still valid.
- Every screen is checked at 390, 768 and 1440 pixels, in the look of all four games where it is shown in them, by keyboard, with axe, and with reduced motion.
- No logo or trade dress of a game is copied. What stands for a game is drawn by us.
- Nothing is pushed before the final Opus review, because a push deploys.

## 1. One living mark

There are two drawings for a reason: the full one has over sixty fine lines, which turn to mush below about 64 pixels.
There is no reason for two animations.
Both drawings get the one of the loading screen: the dragon ignites, the circuit is struck from the spine, light travels to the nodes, coals smoulder and embers rise.
One stylesheet and one set of keyframes serve the loading screen and the application.

- Waiting shows the full drawing, moving exactly like the loading screen.
- Wherever the mark stands, it wakes when its link is hovered or focused, and now and then by itself: at irregular times, about twice a minute, only on a visible page.
- With reduced motion it is still.

## 2. Which session is open

- The list of sessions marks the open one unmistakably: a filled row in the accent with a "You are here" sign. The others look like something to open.
- The bar of a story names the session on every page, once there is more than one, and is the way to another.

## 3. What game, what language

- Every story and ready-made story wears a ribbon with an emblem drawn for its game and the name of the game, in the look of that game.
- The flag of its language stands at the bottom right, always, with its name for those who listen.

## 4. A library that can grow

- The story played last stands first and large: "Go on" leads straight to where they stopped.
- Stories can be pinned, and pinned ones stand before the others.
- From a handful of stories on, there is a bar to find them: words, game, and an order (played last, newest, by name). What is chosen survives going back and is in the address.
- Cards get denser as there are more.
- `world` keeps the pin, `play` knows when a story was played last, and the page puts them together, because `world` may not use `play`.

## 5. Play again from the top

It moves from the end of the opening to its head, beside where the evening stands and the way back into it, with an icon.
It still asks first.

## 6. Your own picture for a scene

"What it looks like" gets "Your own picture": upload, replace, remove, and "Copy the description" to have it painted elsewhere, as for a portrait.
The picture shows wherever the scene does.
The clean-up of unused pictures has to know about it, or it is gone after a day.
`illustration` writes the description, as it does for portraits, and `script` asks it for it.

## 7. Faces for the players

- `Campaign.party` holds the players with an id, a name and a portrait. `players` stays: it is what an older frontend reads and sends.
- When only names arrive, a player keeps the portrait under the same name, and one who was renamed keeps it by their place in the list.
- The page of people shows them as cards with a portrait to upload. The map, the turn order and the players' screen show it.
- The file goes when the player goes.

## 8. Music

- Gemumasuta hosts no music and invents no address. A piece of music is a title, who it is by, why it fits, and optionally a link the GM pasted. See ADR 023.
- A story has music for any time, a scene has its own, and each piece is for the scene or for the fight.
- The AI names pieces that exist. It cannot know addresses, so each one opens a search at YouTube or Spotify, and the GM can paste the right link.
- Without a key there are still ideas: searches made from the game, the place and its atmosphere.
- In play a player stays while they move between scenes and into the fight. On entering a scene with its own music it offers to change, and never changes by itself.
- YouTube and Spotify play inside the page, and are only loaded when the GM presses play. The page about privacy says so.
- During play "Something else" asks for music that fits what just happened, and what is good can be kept with the scene.

## 9. and 10. Signing in

- The ways to sign in are equal: same size, same weight, side by side, each with its mark. On a phone they stay easy to hit.
- "Credits" leaves the page, and is reached from the profile menu when signed in. The page itself needs a sign-in too.

## 11. Signing out leaves nothing behind

- Signing out removes everything this site keeps in the browser, in every open tab, once it worked. Words that were still being saved are saved first.
- Pictures in the cache of the browser are the only thing left, and the privacy page says only that.

## Parts, built in parallel

| Part | Items | Migrations |
|---|---|---|
| A | 1, 2, 5 | none |
| B | 9, 10, 11 | none |
| C | 3, 4 | V172, V173 |
| D | 6 | V174 if needed |
| E | 7 | V175 if needed |
| F | 8 | V176 if needed |

Each part comes with tests in the style of the repository, its fake server, and screenshots that were looked at.
One Opus review follows when all of them are on main.
