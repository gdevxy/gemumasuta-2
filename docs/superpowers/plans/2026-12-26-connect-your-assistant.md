# Connect Your Assistant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A GM connects Claude or OpenCode, which can read their stories and suggest additions that wait until the GM keeps them.

**Architecture:** `identity` becomes an OAuth authorization server for assistants and guards `/mcp`. A new context, `suggestion`, holds the MCP tools and what waits. Keeping goes through the published interfaces of `world` and `script`. The Worker passes the new addresses on, and the frontend gets three screens: connect, allow, and read a suggestion.

**Tech Stack:** Java 25, Spring Boot 4.2.1, Spring Security 7.2.1 (`spring-boot-starter-security-oauth2-authorization-server`), Spring AI 2.1.1 (`spring-ai-starter-mcp-server-webmvc`), PostgreSQL, React 19, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-26-claude-connector-design.md`

## Global Constraints

- Work ends up on `main`, as Gabriel asked, and is never pushed: a push to `main` deploys.
- Commit messages carry no co-author line.
- Never use the em dash. Java uses tabs, records for values, constructor injection, package-private by default. Tests are snake_case, without sleeping. Comment only what the code cannot say.
- Domain code is plain Java, and incoming and outgoing adapters do not know each other. When `ArchitectureTest` fails, fix the design.
- Dependencies come from Maven Central, with versions managed by the Spring Boot and Spring AI BOMs.
- The screen never says "MCP", "OAuth", "token", "client", "draft", "prompt" or "cue".
- Tokens, codes and story text never appear in a log, an error message or, unhashed, in the database.
- Access lasts 1 hour, a refresh token 30 days and once. At most 50 suggestions wait per GM.
- Access is sent only to `https://claude.ai/api/mcp/auth_callback`, or over `http` to `localhost` or `127.0.0.1` on any port and path.
- `J/` below means `src/main/java/ch/gdevxy/gemumasuta/`, `T/` means `src/test/java/ch/gdevxy/gemumasuta/`, `F/` means `frontend/src/`.
- Run one backend test class with `./mvnw -q test -Dtest=<Class>`. Before each commit run what the task names, plus `-Dtest=ArchitectureTest` for backend tasks.

## What was checked in the libraries

Read in the 7.2.1 sources, so do not rediscover it:

- `OAuth2RefreshTokenGenerator` answers null for public clients, and `PublicClientAuthenticationProvider` demands a `code_verifier`. Both kinds of assistant are public clients, so Task 1 brings its own refresh token generator and its own authentication for `grant_type=refresh_token`.
- The default redirect check allows any port for loopback IP addresses, but not for `localhost`.
- The default registration check refuses a request that names scopes. Assistants may name them.
- `JdbcOAuth2AuthorizationService` stores tokens as they are, in a table without a schema. It is not used.
- Repeats of a request with the same refresh token are refused only for minutes, in memory. Ending the connection on reuse is ours to do.
- The protected resource metadata and the bearer challenge build addresses from the request, which behind the Worker is the wrong host. Both must use the public address.

## Review Focus

- The GM presses "Allow" after their session has ended: they sign in and get the question again, not an error (Task 2).
- An assistant repeats a request because the answer was lost: one suggestion, not two (Task 5).
- The GM keeps a suggestion in one tab after changing or discarding it in another: a clear message, nothing added twice (Task 5, Task 9).
- A person that a suggested scene needs was removed while it waited: the scene can still be kept, without them (Task 5).
- Text from an assistant contains HTML or very long words: shown as plain text, without sideways scrolling (Task 9).

---

### Task 1: Access for assistants

Proves the riskiest part first: register, authorize, exchange, renew.

**Files:**
- Modify: `pom.xml` (add `spring-boot-starter-security-oauth2-authorization-server`)
- Create: `src/main/resources/db/migration/V090__identity_connections.sql`
- Create: `J/identity/domain/Connection.java`, `J/identity/domain/Connections.java`
- Create: `J/identity/adapter/in/web/AssistantAccess.java` (the security chain, `@Order(1)`), `RegisteredAssistants.java` (registration rules), `RefreshWithoutSecret.java` (converter and provider), `AccessTokens.java` (token generator)
- Create: `J/identity/adapter/out/persistence/JdbcAssistantRegistrations.java` (`RegisteredClientRepository`), `JdbcAuthorizations.java` (`OAuth2AuthorizationService`), `JdbcConnections.java`
- Modify: `J/identity/adapter/in/web/IdentitySettings.java` (`publicAddress` loses its default), `application-local.yml` (`public-address: http://localhost:3000`), `application-test.yml` (`public-address: http://localhost`)
- Test: `T/identity/adapter/in/web/AssistantAccessTest.java`, `T/identity/adapter/in/web/AssistantFlow.java` (helper that walks the flow with MockMvc)

**Interfaces:**
- Produces:

```java
public record Connection(UUID id, GmId gm, String assistant, String host, Instant since, Instant lastUsed) {}

public interface Connections {
	List<Connection> of(GmId gm);
	/** Empty when the access has expired or its connection has ended. Notes the use, at most once a minute. */
	Optional<Connection> using(String accessToken);
	/** @return false when there is no such connection of this game master */
	boolean end(GmId gm, UUID connection);
	void endAll(GmId gm);
	/** Removes what expired, and registrations older than a day without a connection. */
	void cleanUp();
}

// AssistantFlow, for tests
String register(String redirectUri);                        // the client id
String askFor(String clientId, String redirectUri, GmId gm); // the state of the waiting question
Tokens allow(String clientId, String state, GmId gm);        // record Tokens(String access, String refresh)
MockHttpServletResponse renew(String clientId, String refresh);
```

- Tables, all in `identity`:
  - `assistant_registration(id UUID PK, client_id TEXT UNIQUE, name TEXT, redirect_uris JSONB, created_at)`
  - `connection(id UUID PK, account_id UUID, registration_id UUID FK CASCADE, redirect_uri TEXT, code_challenge TEXT, state TEXT, code_hash, code_expires_at, code_used BOOLEAN, access_hash, access_expires_at, refresh_hash, refresh_expires_at, created_at, last_used_at)`, with a unique index on each hash and on `state`. `account_id` references `identity.account` with `ON DELETE CASCADE`.
  - `spent_refresh_token(hash TEXT PK, connection_id UUID FK CASCADE)`

- [ ] **Step 1: Write the failing tests** in `AssistantAccessTest` (`@IdentityTest`)

```java
@Test void an_assistant_registers_asks_and_receives_access()      // allow(...) answers both tokens, expires_in is 3600
@Test void access_is_renewed_without_a_secret()                   // renew -> 200, both tokens differ from the first ones
@Test void a_refresh_token_works_once_and_its_reuse_ends_the_connection()
// renew(first) ok, renew(first) -> 400 invalid_grant, renew(second) -> 400 invalid_grant, connections.of(gm) is empty
@ParameterizedTest // "https://claude.ai/api/mcp/auth_callback", "http://localhost:3118/callback", "http://127.0.0.1:19876/callback"
void access_may_be_sent_to(String redirectUri)                    // register -> 201
@ParameterizedTest // "https://evil.example/cb", "https://claude.ai.evil.example/api/mcp/auth_callback", "http://claude.ai/api/mcp/auth_callback",
                   // "https://localhost/cb", "http://localhost@evil.example/cb", "opencode://callback", "http://localhost/cb#x"
void access_is_never_sent_to(String redirectUri)                  // register -> 400 invalid_redirect_uri
@Test void localhost_may_use_another_port_than_it_registered()    // register :3118, ask with :4000 -> the question, not an error
@Test void localhost_may_not_use_another_path()                   // 400, and no Location header
@Test void a_request_without_a_code_challenge_is_refused()
@Test void a_plain_code_challenge_is_refused()
@Test void a_request_for_another_resource_is_refused()            // resource=https://other.example -> invalid_target
@Test void a_request_without_a_scope_is_refused()                 // invalid_scope, because Spring would skip the question
@Test void the_question_is_asked_again_although_it_was_answered_before()
@Test void a_code_works_once()
@Test void a_code_needs_the_verifier_it_was_asked_with()
@Test void a_registration_gets_no_secret_and_no_other_rights_whatever_it_asks_for()
// asks for client_secret_basic, client_credentials and scope "admin": answer has token_endpoint_auth_method none,
// no client_secret, grants authorization_code and refresh_token, scope "stories"
@Test void the_database_never_holds_a_usable_token()
// after allow and renew: no text column of identity.connection or identity.spent_refresh_token contains any issued value
@Test void the_metadata_names_the_public_address()
// GET /.well-known/oauth-authorization-server: issuer "http://localhost", registration_endpoint present,
// code_challenge_methods_supported ["S256"], token_endpoint_auth_methods_supported contains "none", scopes_supported ["stories"]
```

- [ ] **Step 2: Run them to see them fail**

Run: `./mvnw -q test -Dtest=AssistantAccessTest`
Expected: FAIL, 401 for `/oauth2/register`

- [ ] **Step 3: Migration, registrations and connections**
  - Tokens and codes are stored as SHA-256 in base64url. Only `JdbcAuthorizations` and `JdbcConnections` hash.
  - `JdbcAuthorizations` rebuilds an `OAuth2Authorization` from the columns, never from a serialised object. Its principal is `UsernamePasswordAuthenticationToken.authenticated(accountId, null, List.of())`.
  - `save` receives authorizations that were loaded, whose token values are already hashes. Mark a loaded value with the prefix `sha256:` and store it unchanged. `findByToken` always hashes what it is given, so a leaked hash opens nothing.
  - When `save` replaces a refresh token, the old hash goes to `spent_refresh_token`. `findByToken` with a spent one deletes the connection and answers null. That deletion must survive the refused request, so it runs in its own transaction.
  - `Connections.of` leaves out rows without an access token: those are questions, not connections.

- [ ] **Step 4: The security chain** in `AssistantAccess`
  - Matches the authorization server's endpoints only. `/oauth2/authorization/**` stays with the existing chain.
  - Issuer is the public address. Consent page is `/connect`. Consent is always required, through `setAuthorizationConsentRequired(_ -> true)` and an `OAuth2AuthorizationConsentService` that remembers nothing.
  - Access tokens are opaque (`OAuth2TokenFormat.REFERENCE`), 32 random bytes. Refresh tokens likewise. `reuseRefreshTokens` is false.
  - `RegisteredAssistants` replaces the registered client converter, so every registration has the same fixed shape: method `none`, the two grants, scope `stories`, proof key and consent required. The name is stripped, cut to 60 characters, and "An assistant" when blank.
  - One method decides on redirect addresses, for registering and asking alike: `static boolean RegisteredAssistants.mayReceiveAccess(String redirectUri)`, on a parsed `java.net.URI` with user info, query and fragment refused.

- [ ] **Step 5: Run the tests**

Run: `./mvnw -q test -Dtest='AssistantAccessTest,SessionTest,ProviderSignInTest,SignInSettingsTest,ArchitectureTest'`
Expected: PASS

- [ ] **Step 6: Commit** `Issue access to assistants that a game master allows`

### Task 2: The question, and coming back to it after signing in

**Files:**
- Create: `J/identity/adapter/in/web/ReturnToQuestion.java`, `J/identity/adapter/in/web/ConnectionController.java`
- Modify: `J/identity/adapter/in/web/SecurityConfiguration.java` (success handler, permit `GET /oauth2/continue`), `AssistantAccess.java` (entry point), `frontend/src/api/contract.ts`
- Test: `T/identity/adapter/in/web/QuestionTest.java`

**Interfaces:**
- Consumes: `AssistantFlow`, `Connections` from Task 1.
- Produces: `ReturnToQuestion.remember(HttpServletRequest)` and `String ReturnToQuestion.next(HttpServletRequest)`, which answers and forgets the remembered path, or `/`.
- Produces HTTP:

```ts
/* Connections: assistants the GM lets into their stories.
 * GET    /connections                               -> Connection[]     newest first
 * GET    /connections/question?state=               -> ConnectionQuestion   404 when it is not yours or was answered
 * DELETE /connections/{id}                          -> 204
 * GET    /oauth2/continue            PUBLIC (not under /api) goes on where signing in interrupted a question, or to /
 */
export interface Connection { id: Id; assistant: string; host: string; since: string; lastUsed: string }
export interface ConnectionQuestion { assistant: string; host: string; onThisComputer: boolean }
```

- [ ] **Step 1: Write the failing tests**

```java
@Test void whoever_is_signed_out_signs_in_first_and_returns_to_the_same_question()
// GET /oauth2/authorize?... signed out -> 302 /sign-in?connecting; sign in locally in that session; GET /oauth2/continue -> 302 to the same path and query
@Test void signing_in_with_a_provider_returns_to_the_question_too()     // ReturnToQuestion.next is what the success handler redirects to
@Test void the_question_is_returned_to_only_once()                      // a second /oauth2/continue -> /
@Test void only_an_address_of_our_own_is_ever_returned_to()             // remember() with a request for "//evil.example" -> next() is "/"
@Test void signing_in_without_a_question_ends_on_the_stories()          // -> /
@Test void the_question_names_who_asks_and_where_access_goes()
// claude.ai callback, registered as "Totally Gemumasuta": {assistant: "Claude", host: "claude.ai", onThisComputer: false}
// localhost callback, registered as "opencode": {assistant: "opencode", host: "localhost", onThisComputer: true}
@Test void somebody_elses_question_is_not_found()
@Test void refusing_tells_the_assistant()                               // POST /oauth2/authorize without scope -> 302 with error=access_denied
@Test void answering_after_the_session_ended_leads_to_signing_in()      // POST signed out -> 302 /sign-in?connecting, and the question is still waiting
```

- [ ] **Step 2: Run** `./mvnw -q test -Dtest=QuestionTest`. Expected: FAIL
- [ ] **Step 3: Implement.** The path and query are kept in the session under one attribute. For a `POST` that arrives signed out, remember `/connect?client_id=...&scope=stories&state=...` built from its parameters. The assistant is called "Claude" whenever the host is `claude.ai`, whatever it calls itself.
- [ ] **Step 4: Run** `./mvnw -q test -Dtest='QuestionTest,SessionTest,ArchitectureTest'`. Expected: PASS
- [ ] **Step 5: Commit** `Ask the game master before an assistant gets access`

### Task 3: Connections end when they should

**Files:**
- Modify: `J/identity/adapter/in/web/WithdrawnInvitations.java`, `AccessTokens.java`, `ConnectionController.java`
- Create: `J/identity/adapter/in/schedule/ConnectionCleanUp.java` (hourly), `J/identity/adapter/in/web/RegistrationLimit.java`
- Test: `T/identity/adapter/in/web/ConnectionTest.java`

- [ ] **Step 1: Write the failing tests**

```java
@Test void a_game_master_sees_only_their_own_connections()
@Test void a_removed_connection_stops_working_at_once()                  // connections.using(access) is empty, renew -> invalid_grant
@Test void removing_somebody_elses_connection_is_not_found()             // 404, and it still works
@Test void signing_out_keeps_the_connection()
@Test void whoever_is_not_invited_any_more_loses_their_connections_when_the_application_starts()
@Test void whoever_is_not_invited_any_more_cannot_renew()                // invalid_grant, and the connection is gone
@Test void a_connection_unused_for_30_days_ends()                        // move refresh_expires_at back with JdbcClient, then cleanUp()
@Test void a_registration_that_led_nowhere_is_removed_after_a_day()      // and one with a connection stays
@Test void too_many_registrations_are_refused_for_a_while()              // the 21st within a minute -> 429 with Retry-After
```

- [ ] **Step 2: Run** `./mvnw -q test -Dtest=ConnectionTest`. Expected: FAIL
- [ ] **Step 3: Implement.** Counting takes a `java.time.Clock`, so the tests need no waiting. The limit on registrations is for everybody together, in memory, because there is a single instance.
- [ ] **Step 4: Run** `./mvnw -q test -Dtest='ConnectionTest,SessionTest,AssistantAccessTest,ArchitectureTest'`. Expected: PASS
- [ ] **Step 5: Commit** `End connections that were removed, unused or withdrawn`

### Task 4: What other contexts may ask of world, script and ruleset

**Files:**
- Modify: `J/world/Worlds.java`, `J/world/application/WorldService.java`, `J/script/Scripts.java`, `J/script/application/ScriptService.java`
- Move: `J/script/application/SessionCard.java` to `J/script/SessionCard.java`
- Create: `J/ruleset/HouseStyle.java`
- Modify: `J/assistant/domain/prompt/Style.java` (uses `HouseStyle`)
- Test: `T/world/WorldsTest.java`, `T/script/ScriptModuleTest.java`, `T/assistant/domain/prompt/PromptsTest.java` (unchanged, must stay green)

**Interfaces:**
- Produces:

```java
// Worlds
List<StoryCard> stories(GmId gm);                                  // newest first
record StoryCard(CampaignId id, GameKey game, String title, String premise) {}
PersonView add(GmId gm, CampaignId campaign, NewPerson person);    // keeps the id given
SecretView add(GmId gm, CampaignId campaign, SecretView secret);   // keeps the id given
/** Refuses with InvalidInputException what could not be added to a story of this game. Stores nothing. */
void check(GameKey game, NewPerson person);
void check(SecretView secret);

// Scripts
List<SessionCard> cards(GmId gm, CampaignId campaign);
SceneView addScene(GmId gm, SessionId session, NewScene scene);
void check(NewScene scene);                                        // as above

// HouseStyle: "HOW IT SOUNDS", "WHAT NEVER HAPPENS" and "THE GAME", as they stand in Style today
public static String of(GameSystem game);
```

- [ ] **Step 1: Write the failing tests**

```java
// WorldsTest
@Test void stories_are_listed_for_their_owner_only()
@Test void a_person_and_a_secret_are_added_under_the_id_they_were_given()
@Test void adding_to_somebody_elses_story_is_not_found()
@Test void a_person_who_would_be_refused_is_refused_by_the_check()   // a sheet field the game does not have, message names the field
// ScriptModuleTest
@Test void a_scene_is_added_to_the_end_of_a_session()
@Test void a_scene_that_would_be_refused_is_refused_by_the_check()   // a map 41 squares wide
```

- [ ] **Step 2: Run** `./mvnw -q test -Dtest='WorldsTest,ScriptModuleTest'`. Expected: FAIL, does not compile
- [ ] **Step 3: Implement** by delegating to the existing services. The sentence about handles such as p1, the section on the material and the task stay in `Style`, so the text of the existing prompts does not change.
- [ ] **Step 4: Run** `./mvnw -q test -Dtest='WorldsTest,World*Test,ScriptModuleTest,PromptsTest,ArchitectureTest'`. Expected: PASS
- [ ] **Step 5: Commit** `Let other contexts add people, secrets and scenes`

### Task 5: Suggestions wait, and are kept or discarded

**Files:**
- Create: `J/suggestion/package-info.java` (allowed: `shared`, `ruleset`, `world`, `script`, `play`)
- Create: `J/suggestion/domain/{SuggestionId,Suggestion,Contents,Suggestions}.java`, `J/suggestion/application/{Inbox,Arrival,Keeping}.java`, `J/suggestion/adapter/out/persistence/JdbcSuggestions.java`, `J/suggestion/adapter/in/events/SuggestionCleanUp.java`
- Create: `src/main/resources/db/migration/V100__suggestion_waiting.sql`
- Test: `T/suggestion/domain/ContentsTest.java`, `T/suggestion/SuggestionModuleTest.java`

**Interfaces:**
- Consumes: Task 4.
- Produces:

```java
/** Every kind has the same shape, and uses the parts it needs. */
public record Contents(StoryHead story, List<NewPerson> people, List<SecretView> secrets, SessionHead session, List<NewScene> scenes) {
	public record StoryHead(String title, String premise, String tone) {}
	public record SessionHead(String title, String recap, String opening, List<Hour> timeline) {}
}
public enum Kind { STORY, SESSION, SCENE, PERSON }

/** @param names what the assistant calls the people and secrets brought along, so that it can refer to them later */
public record Suggestion(SuggestionId id, GmId gm, Kind kind, GameKey game, CampaignId campaign, SessionId session,
		Contents contents, Map<String, UUID> names, String from, Instant at, long version) {}

// Arrival, what an assistant hands in. People and secrets are referred to by the id of an existing one or by a name.
public record Named<T>(String name, T what) {}
public record Parcel(StoryHead story, List<Named<NewPerson>> people, List<Named<String>> secrets, SessionHead session, List<SceneParcel> scenes) {}
public record SceneParcel(NewScene scene, List<String> people, List<String> secrets, List<String> foes) {} // foes in the order of the fight's foes
Suggestion Arrival.story(GmId gm, String from, GameKey game, Parcel parcel);
Suggestion Arrival.session(GmId gm, String from, CampaignId story, Parcel parcel);
Suggestion Arrival.scene(GmId gm, String from, SessionId session, Parcel parcel);
Suggestion Arrival.person(GmId gm, String from, CampaignId story, Parcel parcel);
Suggestion Arrival.add(GmId gm, SuggestionId to, Parcel parcel);   // only to STORY and SESSION, raises the version

// Inbox
List<Suggestion> Inbox.waiting(GmId gm);                            // newest first
Suggestion Inbox.read(GmId gm, SuggestionId id);
void Inbox.discard(GmId gm, SuggestionId id);

// Keeping
Kept Keeping.keep(GmId gm, SuggestionId id, Contents asChanged, long readVersion);
public record Kept(CampaignId campaign, SessionId session, UUID person, UUID scene) {} // null where nothing was added
```

- [ ] **Step 1: Write the failing tests**

```java
// ContentsTest, plain Java
@Test void a_scene_may_refer_to_somebody_the_suggestion_brings()
@Test void an_unknown_name_is_refused_by_name()                       // message contains "Mira" and says what is known
@Test void two_people_with_the_same_name_are_refused()
@Test void a_suggestion_without_what_it_is_about_is_refused()         // PERSON without a person, SCENE with two scenes
@Test void a_blank_sheet_value_is_refused()
// SuggestionModuleTest, real PostgreSQL
@Test void nothing_reaches_the_story_before_it_is_kept()
@Test void keeping_a_whole_story_adds_its_people_secrets_session_and_scenes()
@Test void keeping_a_person_adds_the_secret_they_bring()
@Test void keeping_fails_as_a_whole()                                 // the last scene is invalid: no person was added, it still waits
@Test void keeping_twice_at_the_same_time_adds_once()                 // two threads, one Kept, one NotFoundException
@Test void keeping_what_changed_since_it_was_read_is_refused()        // add(), then keep with the old version -> StaleVersionException
@Test void what_the_game_master_took_out_is_not_added()
@Test void a_scene_can_be_kept_after_somebody_in_it_was_removed()     // kept without them, foes included
@Test void the_same_suggestion_sent_again_is_answered_with_the_first()
@Test void the_fifty_first_is_refused_until_the_game_master_decides()
@Test void somebody_elses_suggestion_is_not_found()                   // read, add, keep, discard
@Test void suggesting_to_somebody_elses_story_or_session_is_not_found()
@Test void it_goes_with_the_story_or_session_it_was_meant_for()       // CampaignRemoved, SessionRemoved
```

- [ ] **Step 2: Run** `./mvnw -q test -Dtest='ContentsTest,SuggestionModuleTest'`. Expected: FAIL, does not compile
- [ ] **Step 3: Implement**
  - Table `suggestion.waiting(id UUID PK, owner_id, campaign_id NULL, session_id NULL, content JSONB, fingerprint TEXT, arrived_at, version)`, unique on `(owner_id, fingerprint)`. The fingerprint is the SHA-256 of kind, target and parcel as they first arrived.
  - `Arrival` resolves every reference, gives what is brought a random id, and calls the `check` methods of Task 4. References are checked against the story as it is now.
  - Counting and adding hold a PostgreSQL advisory transaction lock on the owner. `Keeping` locks the row, compares versions, adds in the order story or people, secrets, session, scenes, and deletes the row, all in one transaction.
  - People and secrets that were removed meanwhile are left out by `Scripts`, which is right when keeping.
- [ ] **Step 4: Run** `./mvnw -q test -Dtest='ContentsTest,SuggestionModuleTest,ArchitectureTest'`. Expected: PASS
- [ ] **Step 5: Commit** `Keep what assistants suggest apart until the game master decides`

### Task 6: Suggestions over HTTP

**Files:**
- Create: `J/suggestion/adapter/in/web/SuggestionController.java`
- Modify: `F/api/contract.ts`
- Test: `T/suggestion/adapter/in/web/SuggestionApiTest.java`

**Interfaces:**
- Produces:

```ts
/* Suggestions: what an assistant wrote, waiting for the GM to decide.
 * GET    /suggestions                               -> SuggestionCard[]  newest first
 * GET    /suggestions/{id}                          -> Suggestion
 * POST   /suggestions/{id}/keep      SuggestedParts & { version } -> Kept   409 when something was added since it was read
 * DELETE /suggestions/{id}                          -> 204
 */
export type SuggestionKind = 'STORY' | 'SESSION' | 'SCENE' | 'PERSON'
export interface SuggestionCard {
  id: Id; kind: SuggestionKind; from: string; at: string; game: GameKey; title: string
  campaignId: Id | null; story: string | null; people: number; secrets: number; scenes: number
}
export interface SuggestedParts {
  story: { title: string; premise: string; tone: string } | null
  people: (PersonDraft & { id: Id })[]; secrets: Secret[]
  session: { title: string; recap: string; opening: string; timeline: Hour[] } | null
  scenes: SceneDraft[]
}
export interface Suggestion extends SuggestedParts {
  id: Id; kind: SuggestionKind; from: string; at: string; game: GameKey; version: number
  campaignId: Id | null; sessionId: Id | null
  /** Somebody or something it refers to was removed meanwhile, and will be left out. */
  incomplete: boolean
}
export interface Kept { campaignId: Id; sessionId: Id | null; personId: Id | null; sceneId: Id | null }
```

- [ ] **Step 1: Write the failing tests**: `the_list_says_what_each_brings`, `reading_answers_every_part`, `an_incomplete_one_says_so`, `keeping_answers_where_it_went`, `keeping_an_old_version_is_a_conflict` (409), `discarding_removes_it` (204, then 404), `somebody_elses_is_not_found` (404 for all four)
- [ ] **Step 2: Run** `./mvnw -q test -Dtest=SuggestionApiTest`. Expected: FAIL
- [ ] **Step 3: Implement** in the style of `ScriptController`
- [ ] **Step 4: Run** `./mvnw -q test -Dtest='SuggestionApiTest,ArchitectureTest'`. Expected: PASS
- [ ] **Step 5: Commit** `Offer suggestions to the frontend`

### Task 7: The door for assistants, and what they can do

**Files:**
- Modify: `pom.xml` (add `spring-ai-starter-mcp-server-webmvc`), `application.yml` (`spring.ai.mcp.server`: name `Gemumasuta`, protocol `STATELESS`, type `SYNC`, `streamable-http.mcp-endpoint: /mcp`, instructions as below)
- Create: `J/identity/adapter/in/web/AssistantDoor.java` (security chain for `/mcp` and `/.well-known/oauth-protected-resource/**`, `@Order(2)`), `RequestLimit.java`
- Create: `J/suggestion/adapter/in/mcp/{ReadingTools,SuggestingTools,Caller,Answers}.java`
- Test: `T/identity/adapter/in/web/AssistantDoorTest.java`, `T/suggestion/adapter/in/mcp/ToolsTest.java`, `T/ConnectedAssistantTest.java`

**Interfaces:**
- Consumes: `Connections.using`, `Inbox`, `Arrival`, `HouseStyle`, `Worlds.stories`, `Scripts.cards`, `Evenings`.
- Produces: the authenticated principal on `/mcp` is named after the account id and has the attribute `assistant`. `Caller` is `record Caller(GmId gm, String assistant)`, read from the `McpTransportContext`, because a tool may run on another thread than the request.
- Tools, with `readOnlyHint` on the first five and `destructiveHint=false` on the rest:

| Tool | Input |
|---|---|
| `list_stories` | |
| `read_story` | `storyId` |
| `read_session` | `sessionId` |
| `how_to_write` | `game` |
| `list_waiting_suggestions` | |
| `suggest_story` | `game`, `title`, `premise`, `tone`, `people`, `secrets`, `session` |
| `suggest_session` | `storyId`, `title`, `recap`, `opening`, `timeline`, `people`, `secrets` |
| `suggest_scene` | `sessionId`, `scene`, `people`, `secrets` |
| `suggest_person` | `storyId`, `person`, `secrets` |
| `add_to_suggestion` | `suggestionId`, `people`, `secrets`, `scenes` |

- Instructions for the assistant, exact: `These are the stories of a game master who plays in person. Call how_to_write before you write anything. You can only suggest: everything waits in Gemumasuta until the game master keeps it there. For a story or a session, suggest it first, then add its people and scenes one at a time with add_to_suggestion. Always give the game master the link you get back.`

- [ ] **Step 1: Write the failing tests**

```java
// AssistantDoorTest
@Test void without_access_the_answer_says_where_to_get_it()
// POST /mcp -> 401, WWW-Authenticate: Bearer resource_metadata="http://localhost/.well-known/oauth-protected-resource/mcp", scope="stories"
@Test void the_door_describes_itself_with_the_public_address()        // resource "http://localhost/mcp", authorization_servers ["http://localhost"]
@Test void a_session_cookie_does_not_open_it()                        // 401
@Test void access_does_not_open_the_rest()                            // Bearer on /api/me -> 401
@Test void expired_access_is_refused()                                // 401
@Test void too_many_requests_of_one_connection_wait()                 // the 121st within a minute -> 429 with Retry-After, another connection still works
// ToolsTest
@Test void a_story_is_read_with_secrets_facts_and_what_players_know()
@Test void a_session_is_read_with_what_happened_in_play()
@ParameterizedTest void somebody_elses_is_not_found(String tool)      // every tool that takes an id: isError, "not found"
@Test void a_mistake_is_explained_and_can_be_corrected()              // unknown name: isError, text names it, second try works
@Test void an_unexpected_failure_tells_nothing_about_the_inside()     // "Something went wrong in Gemumasuta. Try again later."
@Test void every_suggestion_is_answered_with_its_link()               // http://localhost/suggestions/<id>
@Test void no_tool_can_change_or_remove()                             // the list of tools is exactly the ten above
// ConnectedAssistantTest, @SpringBootTest on a random port, with the MCP Java client over streamable HTTP
@Test void an_assistant_connects_reads_suggests_and_is_disconnected()
// register, allow, list_stories, suggest_story, add_to_suggestion, keep over /api, renew, read again, remove the connection, next call -> 401
```

- [ ] **Step 2: Run** `./mvnw -q test -Dtest='AssistantDoorTest,ToolsTest,ConnectedAssistantTest'`. Expected: FAIL
- [ ] **Step 3: Implement the door.** Stateless, without CSRF, with an `OpaqueTokenIntrospector` on `Connections.using`. Metadata and challenge are written with the public address. Exclude Spring AI's automatic tools from anything but `J/suggestion/adapter/in/mcp`.
- [ ] **Step 4: Implement the tools.** `Answers` turns `InvalidInputException` and `NotFoundException` into an error result with their message, and anything else into the fixed sentence, logging only its class name.
- [ ] **Step 5: Run** the three classes plus `ArchitectureTest`, `AssistantApiTest` and `GeminiWriterTest`, since a second Spring AI starter joins the first. Expected: PASS
- [ ] **Step 6: Commit** `Let connected assistants read stories and suggest additions`

### Task 8: The Worker and the development server pass it on

**Files:**
- Modify: `edge/src/index.ts` (`BACKEND_PATHS`), `edge/wrangler.toml` (`run_worker_first`), `edge/src/index.test.ts`, `frontend/vite.config.ts` (proxy)

- [ ] **Step 1: Write the failing tests**: add `/mcp`, `/.well-known/oauth-protected-resource/mcp`, `/.well-known/oauth-authorization-server`, `/oauth2/token` and `/oauth2/continue` to "proxies %s to the backend". Add `keeps_the_challenge`: a 401 with `WWW-Authenticate` arrives unchanged. Add `leaves a redirect to the GM's own computer untouched`: `http://localhost:3118/callback?code=c`. Add `/.well-known/security.txt` to "serves the SPA for %s".
- [ ] **Step 2: Run** `pnpm verify` in `edge/`. Expected: FAIL
- [ ] **Step 3: Add** `/mcp`, `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server` to both lists, and to the Vite proxy
- [ ] **Step 4: Run** `pnpm verify` in `edge/`. Expected: PASS
- [ ] **Step 5: Commit** `Pass assistants on to the backend`

### Task 9: Reading, changing and keeping a suggestion

**Files:**
- Create: `F/writing/ScenePreview.tsx`, `F/writing/PersonPreview.tsx` (moved out of `WriteScene.tsx` and `PeoplePage.tsx`, and completed)
- Modify: `F/features/script/WriteScene.tsx`, `F/features/people/PeoplePage.tsx`, `F/features/newstory/Review.tsx`, `F/features/afterwards/NextSession.tsx` (use them)
- Move: `F/features/afterwards/useKeptInTab.ts` to `F/ui/useKeptInTab.ts`
- Create: `F/api/suggestion.ts`, `F/features/suggestion/{index,SuggestionPage,WaitingForYou}.tsx`, `F/features/suggestion/model.ts`
- Modify: `F/app/router.tsx` (`/suggestions/:suggestionId`), `F/app/Shell.tsx` (note inside a story), `F/features/library/index.tsx`, `F/test/server.ts`
- Test: `F/writing/previews.test.tsx`, `F/features/suggestion/model.test.ts`, `frontend/e2e/suggestions.spec.ts`

**Interfaces:**
- Consumes: the contract of Task 6.
- Produces:

```ts
ScenePreview({ scene, people, secrets, onChange? }: { scene: SceneDraft; people: { id: Id; name: string }[]; secrets: Secret[]; onChange?: (scene: SceneDraft) => void })
PersonPreview({ person, game, onChange? }: { person: PersonDraft; game: Game; onChange?: (person: PersonDraft) => void })
withoutPerson(parts: SuggestedParts, id: Id): SuggestedParts    // also out of scenes and fights
withoutSecret(parts: SuggestedParts, id: Id): SuggestedParts
```

  With `onChange`, name, place, role, `hello`, read-aloud paragraphs and the texts of "If they look closer" can be edited. Everything else is shown only.

- [ ] **Step 1: Write the failing unit tests**: `a scene shows its moments and the whole fight`, `a person shows voice, answers, sheet, skills, attacks and gear`, `nothing can be edited without onChange`, `text with HTML is shown as text`, `taking out a person takes them out of scenes and fights`
- [ ] **Step 2: Write the failing e2e tests** in `suggestions.spec.ts`, each at the sizes in `SIZES`

```ts
test('what waits is on the page with all stories, and nothing is said when nothing waits')
test('a suggested story is read, changed and kept')          // ends on /sessions/{id} with the changed title
test('a suggested person opens in the story after keeping')
test('a story says that something waits for it')
test('"Not this" can be undone')
test('changes survive a reload of the tab')
test('something added meanwhile is shown before it is kept') // 409: reads again, keeps the GM's changes, says what is new
test('one that is gone says so')                             // kept or discarded in another tab
test('an incomplete one says that somebody was removed')
test('very long words do not scroll sideways')               // expectNoSidewaysScroll, expectComfortableTargets
```

- [ ] **Step 3: Run** `pnpm check` and `pnpm e2e suggestions` in `frontend/`. Expected: FAIL
- [ ] **Step 4: Implement.** Words on screen: "Waiting for you", "From {assistant}, today", "brings 1 secret", "Read it", "Keep it", "Not this", "Somebody or something in this was removed. It will be left out.", "{assistant} added something since you opened this. Have a look before you keep it." Changes stay under `useKeptInTab('suggestion-' + id)`. "Not this" uses the existing `useRemoval`. A fight's map uses `Preview` from `@/battleground`.
- [ ] **Step 5: Run** `pnpm check` and `pnpm e2e` in full, because existing screens changed. Look at the pictures in `test-results/pictures` for all three sizes. Expected: PASS, and nothing looks off
- [ ] **Step 6: Commit** `Let the game master read, change and keep suggestions`

### Task 10: Connecting on screen

**Files:**
- Create: `F/api/connection.ts`, `F/features/connect/{index,ConnectPage,AllowPage}.tsx`
- Modify: `F/app/router.tsx` (`/connect` is the question when it has a `state`, otherwise the page about connecting), `F/features/library/index.tsx` (link "Connect your assistant"), `F/features/signin/index.tsx`, `F/test/server.ts`
- Test: `frontend/e2e/connect.spec.ts`

- [ ] **Step 1: Write the failing e2e tests**, at the sizes in `SIZES`

```ts
test('the address can be copied')                             // `${origin}/mcp`
test('connections are listed and can be removed')             // name, since, last used. Asks first, like removing a story
test('the question says who asks, what they may do and where access goes')
test('only for claude.ai is Anthropic named')
test('an assistant on this computer comes with a warning')
test('"Allow" and "Not now" send the answer')                 // a form POST to /oauth2/authorize, with and without scope=stories
test('a question that was answered already says so')          // 404
test('signing in halfway goes on with the question')          // /sign-in?connecting, then the browser goes to /oauth2/continue
```

- [ ] **Step 2: Run** `pnpm e2e connect`. Expected: FAIL
- [ ] **Step 3: Implement.** The question uses the text of the spec. Warning: "This goes to a program on your own computer. Only allow it if you started this yourself just now." On `/sign-in?connecting`, say "Sign in to connect your assistant.", and whoever is or gets signed in goes to `/oauth2/continue` as a page load, not inside the router. The buttons are a plain HTML form, because the answer leaves the site.
- [ ] **Step 4: Run** `pnpm check` and `pnpm e2e`. Look at the pictures. Expected: PASS
- [ ] **Step 5: Commit** `Let the game master connect an assistant`

### Task 11: The whole path, and the documents

**Files:**
- Create: `docs/adr/012-assistants-come-to-us.md`, `frontend/e2e/real-connect.spec.ts` (needs `REAL_API`, like `real.spec.ts`)
- Modify: `docs/adr/README.md`, `docs/adr/005-ai-drafts-gm-decides.md`, `docs/adr/010-production.md`, `docs/architecture/overview.md`, `docs/going-live.md`

- [ ] **Step 1: Write the real test**: against the running backend, register an assistant with a `localhost` callback that the test listens on, open the authorize address signed out, sign in locally, allow, exchange the code, suggest a person over `/mcp`, keep them on screen, remove the connection, and see `/mcp` answer 401.
- [ ] **Step 2: Run it** with the backend on the `local` profile: `REAL_API=http://localhost:8080 pnpm e2e real-connect`. Expected: PASS
- [ ] **Step 3: Connect a real assistant locally**: add `http://localhost:3000/mcp` to Claude Code and to OpenCode, and have each suggest a scene. Fix what is awkward in the tools' descriptions or answers.
- [ ] **Step 4: Write the documents**
  - ADR 012 records: assistants come to us because a subscription cannot be used from another application, additions wait outside the story, assistants register themselves and no address is ever fetched for them, opaque access that is looked up, and one instance for the limits.
  - ADR 005 and 010 each get one line that points to it. The overview gets the row for `suggestion`, and `identity` gains "connections of assistants".
  - `going-live.md` gets "Trying the connector": `curl -i -X POST https://www.gemumasuta.com/mcp` answers 401 with the public address in `WWW-Authenticate`, then connect Claude. It also says that Cloudflare's bot protection must not challenge `/mcp`, `/oauth2/*` and `/.well-known/*`.
- [ ] **Step 5: Run everything**, side by side: `./mvnw clean verify`, `pnpm verify` in `edge/`, `pnpm check` and `pnpm e2e` in `frontend/`. Expected: PASS
- [ ] **Step 6: Commit** `Describe how assistants connect`

After the merge, which only Gabriel decides: he connects the real Claude to production and keeps one suggestion of each kind, and connects OpenCode once.
