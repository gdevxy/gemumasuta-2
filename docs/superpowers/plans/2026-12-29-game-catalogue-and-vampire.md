# A catalogue of games, proved with Vampire

Spec: `docs/superpowers/specs/2026-12-29-game-catalogue-and-vampire-design.md`

**How we work:** sub-agents build, tests come first, and one Opus review closes each milestone. Milestones 1 to 3 go to `main`, and each push deploys. Anything that names Vampire, the spec included, waits in a pull request until Paradox agrees.

## 1. Rules become files (main)
- [x] Record today's `CombatProfile` for many sheets of all four games, empty and odd ones included, as the reference.
- [x] Add the blocks in `ruleset/domain`: amount, boxes, named steps, initiative, numbers to show.
- [x] Read `resources/games/<family>/<edition>.yaml` strictly in a new `ruleset` adapter. A broken file stops the start.
- [x] Move Shadowrun and Paranoia fully to files. Fifth Edition and Draw Steel keep a class for their `CombatProfile` only.
- [x] Add the states hidden, offered and retired. Samples and `/games` show offered games only, and stories of retired ones still open.
- [x] Stop listing the games in `BookTools`, `ReadingTools` and `SuggestingTools`.
- [x] Check: every sheet gives exactly the reference. Write the ADR that replaces 003, then review and push.

## 2. Faces become folders (main)
- [x] Take pictures of the main screens for each game on phone, laptop and table, as the reference.
- [x] Create `frontend/src/faces/` with the `Face` type, automatic discovery and one named default face.
- [x] Move one game per commit: colours, emblem, ribbon, sleeve, music ideas, book signs, and its rules in shared style sheets.
- [x] Make `GameKey` text. Tests check that games and faces match one to one, and that no file outside `faces/` names a game, apart from the exceptions in the spec.
- [x] Check: pictures are the same as before. Write the ADR on faces, then review and push.

## 3. Two kinds of damage, and replaceable parts (main)
- [x] Add `grades` and `decides` to `DamageTrack`, and `grave` to `Combatant`, storage and contract, all optional, so that old fights still load.
- [x] Build the rules: halve and round up, turn boxes when full, spend without halving, heal by kind, areas, undo.
- [x] Build the controls, with the result shown before it is sent. Test them with a made-up game that exists only in tests.
- [x] Let a face replace the damage track, portrait, scene opening and veil. One set of accessibility tests runs over all faces.
- [x] Extend ADR 013, write the guide "Adding a game", then review and push.

## 4. Vampire, first look (pull request)
- [x] Write `vampire/fifth-edition.yaml`, hidden, and compare it with the pages of your book. Recognise "Vampire The Masquerade 5th Edition.pdf" as Vampire.
- [x] Build the face and the blood signature on existing places, and set it beside Shadowrun in grey.
- [x] Judge it ourselves against the grey comparison and improve it until it holds. No stop: you review all graphics at the very end.

## 5. Vampire, finished (pull request)
- [x] Model and paint `SALON`, `CRYPT`, `CLUB`, `CEMETERY` and `FLAT` (62 pictures), and add them to the closed lists on both sides.
- [x] Write the ready-made story, and browser tests that prepare and play a whole evening up to impaired and out.
- [x] Final review, then you look at all graphics.
- [x] Credits, logo and notice, offered, and named in the README and the vision, all in the pull request.
- [ ] **With a yes from Paradox:** merge, which publishes it. **With a no, or no answer:** the pull request is closed and we choose another game as proof.

**Biggest risks:** a small visual change in the four games (caught by the pictures), and frontend and backend going live at different moments (every new field is optional).
