# Open sign-in Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anyone signs in with Google, GitHub or Discord, connects several of them to one account, and can delete that account with everything in it.

**Architecture:** `identity` owns accounts and their ways to sign in, and publishes `AccountRemoved` from `shared`, on which each context removes what is its own.
Connecting a provider is an attempt that is started by a POST and carried in the stored authorization request, so that a plain link never connects.
The invitation list goes.

**Tech Stack:** Java 25, Spring Boot 4.2.1, Spring Security OAuth2 client, Spring Modulith, Spring Session JDBC, PostgreSQL, React, TanStack Query, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-open-sign-in-design.md`

## Global Constraints

- Never use the em dash. Use "-".
- Java uses tabs, records for values, constructor injection, package-private by default. Comment only what the code cannot say.
- Tests are named after behaviour in snake_case. No sleeping, no order dependence. Adapters are tested against real PostgreSQL.
- Applied migrations are never edited. The next ones are `V167` and `V168`.
- `ArchitectureTest` is not changed. `identity` may use only `shared` and `bookshelf`.
- `frontend/src/api/contract.ts` changes together with both sides.
- The new frontend works with an old backend that answers 404 or leaves out a new field: it hides what is not known yet.
- The screen speaks the GM's language: "ways to sign in", never "provider", "identity" or "OAuth".
- No secret, and no rulebook text, in a commit. The Discord application id is a setting and is not committed either.
- Commits go to `main` without a co-author line. Nothing is pushed before Task 7, because a push deploys.
- No review per task. One Opus review in Task 7.

## Review Focus

1. Somebody cancels at Discord: they are back where they started, still signed in, with a message (Task 3).
2. Somebody connects in one tab while signed out or signed in as somebody else in another: nothing is connected (Task 3).
3. A portrait is being painted, or a book uploaded, while the account is deleted: nothing remains (Task 2).
4. A Discord account without an email address, or with a name of only emoji: it works like any other (Task 4).
5. The delete button is pressed twice, or the answer is lost: the GM ends on the sign-in page and not on an error (Tasks 2 and 5).

---

### Task 1: Room for books

**Files:**
- Modify: `bookshelf/application/{Shelving,Shelf}.java`, `bookshelf/domain/{Books,Uploads}.java`, their JDBC adapters, `bookshelf/adapter/in/web/{ShelfResponse,BookController}.java`
- Modify: `frontend/src/api/contract.ts`, `frontend/src/features/books/shelf/`, the fake server in `frontend/src/test/server.ts`
- Test: next to the existing tests of the shelf, and `frontend/e2e/books.spec.ts`

**Interfaces produced:** `Books.bytes(GmId): long`, `Uploads.bytes(GmId): long`, `Shelving.ROOM = 2L * 1024 * 1024 * 1024`, and `used` and `room` in bytes beside `books` and `most` in `ShelfResponse`. Both are optional in `contract.ts`.

- [ ] **Step 1: Write the failing tests** `a_book_that_does_not_fit_any_more_is_refused_and_told_how_much_is_free`, `books_on_their_way_take_room_too`, `a_book_that_exactly_fits_is_welcome`, `a_shelf_above_the_limit_keeps_its_books`, `the_room_is_checked_again_when_the_book_is_put_on_the_shelf`, `a_file_somebody_else_has_takes_room_in_full`. Sizes are written into the tables, no large files. Refused means `InvalidInputException` with "There is not enough room for this book. You have 120 MB left of 2 GB."
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement.** Check in `Shelving.begin` and `Shelving.put`, after `books.reserve(gm)`, beside `MOST_BOOKS`. An upload that is only continued is not checked again in `begin`.
- [ ] **Step 4: Show it** on the books page as "1.2 GB of 2 GB used", hidden when `used` is missing.
- [ ] **Step 5: Run** the bookshelf tests, `pnpm check` and `pnpm e2e books`. Expected: PASS.
- [ ] **Step 6: Commit** `Give every shelf 2 GB of room`.

### Task 2: Delete an account

**Files:**
- Create: `shared/AccountRemoved.java`, `identity/application/Farewell.java`, one listener per context in its existing events package, `src/main/resources/db/migration/V167__identity_removed_accounts.sql`
- Modify: `identity/domain/Accounts.java`, `JdbcAccounts`, `IdentityController`, `application.yml`, the use cases in `world`, `bookshelf`, `provider`, `assistant`, `illustration`, `suggestion`
- Test: `identity/application/FarewellTest.java`, `AccountRemovalTest.java` beside `WholeEveningTest`

**Interfaces produced:** `record AccountRemoved(GmId gm)`, `Farewell.close(GmId)`, `Farewell.sweep(Instant now)`, `DELETE /api/me` -> 204.

- [ ] **Step 1: Write the failing `AccountRemovalTest`.** `nothing_of_a_deleted_account_remains`: fill every context through its own services for two GMs who share one book file, delete one, wait for the events the way other tests here do, then read all tables from `information_schema` and search every column, cast to text, for the id of the deleted GM. Expected: no hit in any table, `event_publication` included, once `sweep` has run too. The other GM still has everything, and the shared file is still stored. The test first asserts that the id is found in every table that has a `gm_id`, `owner_id` or `account_id`, so a table nobody fills makes it fail.
- [ ] **Step 2: Write the failing web tests** `deleting_an_account_signs_out_every_device`, `an_assistant_of_a_deleted_account_is_refused`, `deleting_needs_the_csrf_token`, `signing_in_again_opens_a_new_empty_account`, `deleting_twice_ends_signed_out` (the second answer is 401).
- [ ] **Step 3: Run them.** Expected: FAIL.
- [ ] **Step 4: Write `V167`:** table `identity.removed_account (id UUID PRIMARY KEY, removed_at TIMESTAMPTZ NOT NULL)`, and `DELETE FROM event_publication WHERE completion_date IS NOT NULL`. Look up the property of Spring Modulith that deletes completed publications, and set it in `application.yml`.
- [ ] **Step 5: Implement `Farewell.close`** in one transaction: the account row (its identities and connections cascade), the rows of `identity.web_session` by principal name with SQL of our own, because Spring Session's repository uses its own transaction, a row in `removed_account`, and the event. The controller then invalidates the session of the request.
- [ ] **Step 6: Implement the listeners.** Each tolerates the same event twice. `world` removes each campaign through the existing `CampaignService.remove`, so that `CampaignRemoved` does the rest. `bookshelf` removes each book and discards each upload through `Shelving`, then calls `Disposal.clear`. The others delete their rows by GM. `illustration` also removes pictures by owner, with their files.
- [ ] **Step 7: Implement `Farewell.sweep`:** for accounts removed more than an hour ago, publish `AccountRemoved` once more and forget the row. This catches what a request that was running at that moment still stored. It runs hourly and at the start, like `BookshelfDuties`, because the service sleeps. Test `what_was_still_being_painted_goes_with_the_sweep`.
- [ ] **Step 8: Run** `./mvnw clean verify`. Expected: PASS, `ArchitectureTest` unchanged.
- [ ] **Step 9: Commit** `Let game masters delete their account with everything in it`.

### Task 3: Several ways to sign in, backend

**Files:**
- Create: `identity/domain/WayToSignIn.java`, `identity/application/WaysToSignIn.java`, `identity/adapter/in/web/{ConnectAttempt,SignInController}.java`, `V168__identity_ways_to_sign_in.sql`
- Modify: `identity/application/SignIn.java`, `identity/domain/Accounts.java`, `JdbcAccounts`, `ProviderSignIn`, `SecurityConfiguration`, `contract.ts`
- Test: `identity/application/WaysToSignInTest.java`, `identity/adapter/in/web/ConnectTest.java`

**Interfaces produced:**
- `record WayToSignIn(ExternalIdentity identity, Account.Profile profile, Instant since)`
- `WaysToSignIn.of(GmId): List<WayToSignIn>` oldest first, `connect(GmId, ExternalIdentity, Account.Profile)`, `remove(GmId, String provider)`
- `GET /api/me/sign-ins` -> `{ provider, name, email, since }[]`, without the local one. `POST /api/me/sign-ins/{provider}` -> 204 notes the attempt. `DELETE /api/me/sign-ins/{provider}` -> 204, or 422 for the last one.
- `/oauth2/authorization/{provider}?connect` starts it. It ends on `/profile?connected={provider}`, `/profile?connect=taken&with={provider}`, `/profile?connect=expired` or `/profile?connect=failed`.

- [ ] **Step 1: Write `V168`:** `identity.external_identity` gets `name TEXT`, `email TEXT` and `connected_at TIMESTAMPTZ`, filled from the account, then `name` and `connected_at` become NOT NULL, and `UNIQUE (account_id, provider)`.
- [ ] **Step 2: Write the failing domain and database tests** `the_name_follows_the_way_connected_first`, `signing_in_with_another_way_changes_neither_name_nor_email`, `when_the_first_is_removed_the_next_oldest_takes_over`, `the_last_way_cannot_be_removed`, `two_removals_at_the_same_time_leave_one`, `one_account_has_at_most_one_way_of_each_kind`, `connecting_what_is_connected_already_changes_nothing`, `a_way_that_belongs_to_somebody_else_stays_theirs`.
- [ ] **Step 3: Write the failing web tests,** through the real filter chain against a small HTTP server that plays GitHub: `a_plain_link_connects_nothing`, `a_link_with_connect_but_without_the_post_connects_nothing`, `noting_an_attempt_needs_the_csrf_token`, `after_connecting_both_ways_lead_to_the_same_account`, `an_attempt_older_than_ten_minutes_opens_no_account`, `an_attempt_works_once`, `an_attempt_for_one_does_not_count_for_another`, `whoever_changed_account_meanwhile_connects_nothing`, `cancelling_keeps_the_game_master_signed_in`, `connecting_keeps_the_question_of_an_assistant_apart`. Time comes from a `Clock`.
- [ ] **Step 4: Run them.** Expected: FAIL.
- [ ] **Step 5: Implement.** The POST stores `ConnectAttempt(GmId gm, String provider, Instant until)` in the session. A wrapper around the authorization request resolver takes it out of the session on `?connect`, and puts it into the attributes of the `OAuth2AuthorizationRequest`, which the session keeps until the return. Without a valid attempt it redirects to `/profile?connect=expired`. A wrapper around the authorization request repository hands the attempt to `ProviderSignIn` on the return. `ProviderSignIn` then calls `connect`, never `SignIn.with`, and only when the signed-in GM is the one of the attempt.
- [ ] **Step 6: Run** the identity tests. Expected: PASS. Correct the comment on `ExternalIdentity` only if it is no longer true.
- [ ] **Step 7: Commit** `Let one account have several ways to sign in`.

### Task 4: Discord, and the end of the invitation list

**Files:**
- Modify: `IdentitySettings`, `SignInProviders`, `ProviderSignIn`, `AccessTokens`, `SecurityConfiguration`, `application*.yml`, `src/test/resources/application-test.yml`, `ConnectionTest`, `SessionTest`
- Delete: `GuestList`, `WithdrawnInvitations`, `GuestListTest`

- [ ] **Step 1: Check** Discord's current addresses and fields in its documentation: authorization `https://discord.com/oauth2/authorize`, token `https://discord.com/api/oauth2/token`, user `https://discord.com/api/users/@me`, scopes `identify email`, subject `id`.
- [ ] **Step 2: Write the failing tests** `a_discord_user_is_recognised_by_their_id_and_not_by_their_username`, `the_display_name_wins_over_the_username`, `a_discord_user_without_an_email_address_comes_in`, `a_name_of_only_emoji_is_kept`, `an_unverified_address_is_not_kept` (Discord's `verified` and Google's `email_verified`), and add `discord` to the parameters of `sign_in_keeps_the_callback_address_the_providers_already_know`.
- [ ] **Step 3: Run them.** Expected: FAIL.
- [ ] **Step 4: Implement.** `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET`, empty by default. How each one names its fields stands in one place per provider, so that a further one is one entry.
- [ ] **Step 5: Remove the invitation list** with its setting, the check when tokens are renewed and its tests.
- [ ] **Step 6: Run** `./mvnw clean verify`, and `git grep -niE 'invit|guestlist' src`. Expected: PASS, and no hit about signing in.
- [ ] **Step 7: Commit** `Open the door to everybody, and to Discord`.

### Task 5: The screens

**Files:**
- Create: `frontend/src/features/profile/{WaysToSignIn,DeleteAccount}.tsx`
- Modify: `frontend/src/features/profile/index.tsx`, `frontend/src/features/signin/index.tsx`, `frontend/src/ui/BrandMark.tsx`, `frontend/src/api/{contract,identity}.ts`, `frontend/src/features/credits/index.tsx`, `frontend/src/test/server.ts`
- Test: `frontend/e2e/{profile,signin,accessibility,screens}.spec.ts`

- [ ] **Step 1: Write the failing Playwright tests:** Discord is offered on the sign-in page with its own mark, connecting shows a confirmation, each of `taken`, `expired` and `failed` shows its message once and leaves the address clean, the last way has no "Remove", removing asks first, deleting needs the word `delete` and ends on the sign-in page, a 401 while deleting ends there too, and both sections are hidden when `/me/sign-ins` answers 404. The test about people who are not invited goes.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** with the components of `@/ui`, following the sketch in the spec. The text for `taken` is the one in the spec. The dialog names what goes: stories, people, pictures, books, AI keys and connected assistants. After deleting, everything cached in the browser is cleared.
- [ ] **Step 4: Add Discord** to the sentence about marks in the credits, and a section "Source" that links to `https://github.com/gdevxy/gemumasuta-app`.
- [ ] **Step 5: Look at** the sign-in page and the profile at 390, 768 and 1440 pixels, and correct what looks off.
- [ ] **Step 6: Run** `pnpm check` and `pnpm e2e`. Expected: PASS.
- [ ] **Step 7: Commit** `Show the ways to sign in, and the way out`.

### Task 6: README and documentation

**Files:**
- Create: `docs/development.md`, `docs/operations.md`, `docs/adr/022-anyone-may-come-in.md`, `docs/images/`
- Modify: `README.md`, `CLAUDE.md`, `docs/adr/{README,010-production,020-books-are-read-and-never-loaded}.md`, `docs/architecture/overview.md`
- Delete: `docs/going-live.md`

- [ ] **Step 1: Rewrite `README.md` for game masters:** what it is, who it is for, what an evening with it looks like, the four games, books, their own AI key or assistant, how to begin at `https://www.gemumasuta.com`, and what it does not do. Two or three screenshots come from the app with its sample stories. One line at the end leads developers to `docs/development.md`. It claims nothing the app cannot do, and does not call the project open source, because it has no licence.
- [ ] **Step 2: Move** running it, settings and commands to `docs/development.md`, with links to vision, architecture and decisions.
- [ ] **Step 3: Write `docs/operations.md`** from what still holds in `going-live.md`: how the parts hang together, the variables with Discord and without `INVITED_EMAILS`, what books need, sleeping, every deployment, going back, and trying the connector. The first installation, the change from version 1 and the change of keys go. Then delete `going-live.md` and correct what links to it, except in old plans and specs.
- [ ] **Step 4: Write 022** about open sign-in, several ways for one account, deleting and the 2 GB, and mark the invitation part of 010 as replaced.
- [ ] **Step 5: Check** that every relative link in `README.md`, `CLAUDE.md` and `docs/`, outside `docs/superpowers`, leads to a file.
- [ ] **Step 6: Commit** `Write the README for game masters`.

### Task 7: Review and release

- [ ] **Step 1: Run** `./mvnw clean verify`, `pnpm check`, `pnpm e2e`, and `pnpm verify` in `edge/`. Expected: PASS.
- [ ] **Step 2: Try it** in a browser against the real backend with the profile `local`: a book, the meter, the profile, deleting the account.
- [ ] **Step 3: One Opus review** of everything since `2b26c08`, with the spec and the Review Focus. Fix what is real, and run Step 1 again.
- [ ] **Step 4: Push `main`,** and watch CI and both deployments until `/actuator/health` answers `UP` and `/api/sign-in-options` names all three.
- [ ] **Step 5: Tell Gabriel** that `INVITED_EMAILS` can go, and what to try with a real Discord account.

### Task 8: Privacy policy and terms, held back

**Files:**
- Create: `frontend/src/features/legal/{PrivacyPage,TermsPage}.tsx`
- Modify: `frontend/src/app/router.tsx`, the sign-in page, the credits
- Test: `frontend/e2e/legal.spec.ts`, `accessibility.spec.ts`

- [ ] **Step 1: Collect the facts from the code:** every table, cookie, browser storage and address that data goes to, each with its file.
- [ ] **Step 2: Write both pages** as the spec says, for Gabriel Dinant, `gdevxy@gmail.com`. What is not known is left out and reported, never guessed.
- [ ] **Step 3: Test** that both open signed out and signed in, are linked from the sign-in page and the credits, and pass the accessibility check.
- [ ] **Step 4: Commit** `Say what is kept, and on which terms`. **Do not push** until Gabriel has read both texts.
