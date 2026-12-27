# Own AI keys Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each GM paints and writes with their own Gemini or OpenAI key, or uploads a portrait made elsewhere, and the key of the platform is gone.

**Architecture:** A new context `provider` keeps the encrypted keys and the GM's choice, and is the only place that knows the SDKs of Google and OpenAI.
It hands out an open `AiClient` and never the key itself.
`assistant` and `illustration` ask it for a client per piece of work.

**Tech Stack:** Java 25, Spring Boot, Spring AI 2.1.1 (`spring-ai-google-genai`, `spring-ai-google-genai-image`, `spring-ai-openai`), PostgreSQL, React, TanStack Query, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-27-own-ai-keys-design.md`

## Global Constraints

- Never use the em dash. Use "-".
- Java uses tabs, records for values, constructor injection, package-private by default. Comment only what the code cannot say.
- Tests are named after behaviour in snake_case. No sleeping, no order dependence. Adapters are tested against real PostgreSQL.
- Applied migrations are never edited. The next one is `V140__provider_keys.sql`.
- `frontend/src/api/contract.ts` changes together with both sides.
- The screen speaks the GM's language: "key", "paint", "write", never "provider", "token" or "prompt".
- A key never appears in a response, a log, an exception message or a `toString`. Only its last four characters are shown.
- Commits go to `main` without a co-author line. Nothing is pushed before Task 7, because a push deploys.
- Models: Gemini keeps `gemini-helium` and `gemini-nano-banana-3`. OpenAI uses `gpt-6.2-sol` and `gpt-image-2.6-flare`, size `1024x1536`, quality `medium`.
- Uploaded portraits: JPEG or PNG, at most 8 MB.

## Review Focus

1. A key pasted with spaces or a line break around it: it is trimmed and works (Task 1).
2. A key that worked and was revoked, or ran out of credit: the message names the provider and the cause, and the day's count is given back (Tasks 3 and 4).
3. The provider cannot be reached while a key is added: nothing is kept, an earlier key stays, and the GM is asked to try again (Task 2).
4. The secret on the server was changed: stored keys count as not connected, and the app still starts and works (Task 1).
5. A tall phone photo or a very wide picture as a portrait: it is made smaller but never cut or stretched (Task 6).

## Files

| Path under `src/main/java/ch/gdevxy/gemumasuta/` | Responsibility |
|---|---|
| `provider/{package-info,AiProvider,Job,AiAccess,AiClient,Trouble}.java` | What other contexts may use |
| `provider/domain/{ApiKey,KeyRing,KeyRings,KeyRefusedException}.java` | Which key does which job |
| `provider/application/{KeyCabinet,OpenClients,ClientFactory}.java` | Use cases, and the port that the SDK adapters implement |
| `provider/adapter/out/persistence/{JdbcKeyRings,Seal,SealSettings}.java` | Storage and encryption |
| `provider/adapter/out/{gemini,openai}/` | One factory and one client each |
| `provider/adapter/in/web/KeyController.java` | `/api/ai` |
| `assistant/adapter/out/writer/` | Replaces `assistant/adapter/out/gemini/` |
| `illustration/adapter/out/painter/ClientPainter.java` | Replaces `GeminiPortraitPainter.java` |
| `illustration/application/UploadedPictures.java` | Checks and redraws what a GM brings, for places and portraits |

---

### Task 1: Keep keys safely

**Files:**
- Create: the `provider` root, `domain` and `adapter/out/persistence` files above, `src/main/resources/db/migration/V140__provider_keys.sql`
- Modify: `application.yml`, `application-local.yml`, `src/test/resources/application-test.yml`
- Test: `provider/domain/{ApiKeyTest,KeyRingTest}.java`, `provider/adapter/out/persistence/{SealTest,JdbcKeyRingsTest}.java`

**Interfaces produced:**

```java
public enum AiProvider { GEMINI("Gemini"), OPENAI("OpenAI"); public String title(); }
public enum Job { PAINTING, WRITING }

public record ApiKey(String value) {            // toString answers "ApiKey[...4f2a]"
	public static ApiKey typed(String text);    // trims, InvalidInputException unless [\x21-\x7E]{20,300}
	public String ending();                     // last four characters
}

public record KeyRing(SequencedMap<AiProvider, ApiKey> keys, Map<Job, AiProvider> wishes) {  // keys: oldest first
	public Optional<AiProvider> doing(Job job); // the wish when it has a key, otherwise the oldest key
}

public interface KeyRings {
	KeyRing of(GmId gm);
	void put(GmId gm, AiProvider provider, ApiKey key);   // replacing keeps the age
	void remove(GmId gm, AiProvider provider);
	void wish(GmId gm, Map<Job, AiProvider> wishes);
}
```

- [ ] **Step 1: Write the failing domain tests**

`ApiKeyTest`: `spaces_and_line_breaks_around_a_key_are_ignored`, `what_cannot_be_a_key_is_refused` (`""`, `"short"`, a 20 character text with a space inside, 301 characters; message "This doesn't look like a key. Copy it again from where you made it."), `a_key_never_shows_itself` (`assertThat(key.toString()).doesNotContain(value)`).

`KeyRingTest`: `the_first_key_does_everything`, `a_second_key_changes_nothing_until_it_is_chosen`, `each_job_has_its_own_choice`, `a_removed_key_hands_its_work_to_the_other`, `without_keys_nothing_is_done`.

- [ ] **Step 2: Write the failing adapter tests**

`SealTest`: `what_was_sealed_opens_again`, `the_same_key_never_looks_the_same_twice`, `it_opens_only_for_its_game_master_and_provider`, `it_does_not_open_with_another_secret`, `without_a_secret_nothing_starts` (null, blank, not Base64, not 32 bytes; the message names `AI_KEYS_SECRET`).

`JdbcKeyRingsTest`, with `TestDatabase`: `a_key_comes_back_as_it_was_typed`, `the_database_holds_no_readable_key` (read `sealed` and assert that the bytes do not contain the key), `replacing_a_key_keeps_its_place`, `keys_belong_to_one_game_master`, `a_key_that_cannot_be_opened_counts_as_missing`, `wishes_are_kept`.

- [ ] **Step 3: Run them**

Run: `./mvnw test -Dtest='ApiKeyTest,KeyRingTest,SealTest,JdbcKeyRingsTest'`
Expected: compilation fails, because the types are missing.

- [ ] **Step 4: Implement**

```sql
CREATE SCHEMA provider;

-- The key is encrypted, and opens only for this game master and provider.
CREATE TABLE provider.api_key (
    gm_id    UUID NOT NULL,
    provider TEXT NOT NULL,
    sealed   BYTEA NOT NULL,
    added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    PRIMARY KEY (gm_id, provider)
);

CREATE TABLE provider.wish (
    gm_id    UUID NOT NULL,
    job      TEXT NOT NULL,
    provider TEXT NOT NULL,
    PRIMARY KEY (gm_id, job)
);
```

The tables do not refer to `identity.account`, because no context refers to the tables of another one.
Deleting an account does not exist yet. The record in Task 7 says that it must delete these rows too.

`Seal`: `byte[] close(GmId, AiProvider, ApiKey)` and `Optional<ApiKey> open(GmId, AiProvider, byte[])`. AES-256-GCM from the JDK, 128 bit tag, layout `version byte 1 | 12 random bytes | ciphertext`, additional data `gmId + "/" + provider.name()`. A failure to open answers empty and logs a warning with the provider only.

`SealSettings` binds `gemumasuta.provider.secret` and validates it. `application.yml` sets it to `${AI_KEYS_SECRET:}`. Local and test use 32 zero bytes in Base64, which is visibly not a secret.

`package-info.java`: `@ApplicationModule(displayName = "Provider", allowedDependencies = "shared")`.

- [ ] **Step 5: Run the tests of step 3 and `ArchitectureTest`.** Expected: PASS
- [ ] **Step 6: Commit** `Keep the AI keys of game masters encrypted`

---

### Task 2: Talk to Gemini and OpenAI, and manage keys

**Files:**
- Create: `provider/{AiAccess,AiClient,Trouble}.java`, `provider/application/*`, `provider/adapter/out/{gemini,openai}/*`, `provider/adapter/in/web/KeyController.java`
- Modify: `pom.xml`, `application.yml`, `frontend/src/api/contract.ts`
- Test: `provider/adapter/out/{ClientContract,GeminiClientTest,OpenAiClientTest}.java`, `provider/adapter/in/web/KeyApiTest.java`

**Interfaces produced:**

```java
public interface AiAccess {
	boolean has(GmId gm, Job job);
	Optional<AiClient> open(GmId gm, Job job);
	Optional<AiClient> open(GmId gm, AiProvider provider);
}

public interface AiClient extends AutoCloseable {
	enum Thinking { LOW, MEDIUM, HIGH }
	AiProvider provider();
	ChatModel chat();
	ChatOptions.Builder<?> writing(Thinking thinking, int longestAnswer);
	ImageModel images();
	Trouble troubleIn(Throwable cause);
	@Override void close();
}

/** Why a provider did not answer. Only UNKNOWN may have cost something. */
public enum Trouble { KEY_REFUSED, NOT_ALLOWED, NO_BILLING, NO_CREDIT, DAY_USED_UP, BUSY, TURNED_DOWN, UNREACHABLE, UNKNOWN }

interface ClientFactory {                       // provider.application, public for the adapters
	AiProvider provider();
	AiClient open(ApiKey key);
	void check(AiClient client);                // lists models, throws what the SDK throws
}
```

HTTP, to be added to `contract.ts` under "Your own AI":

```ts
/* GET    /ai                                          -> AiSources
 * PUT    /ai/keys/{provider}     { key }              -> AiSources   422 when the provider refuses it, 503 when it cannot be asked
 * DELETE /ai/keys/{provider}                          -> AiSources
 * PUT    /ai/choice              { painting, writing } -> AiSources  422 for one without a key
 */
export type AiProvider = 'GEMINI' | 'OPENAI'
export interface AiSources {
  providers: { provider: AiProvider; name: string; keyEnding: string | null }[]
  painting: AiProvider | null; writing: AiProvider | null
}
```

- [ ] **Step 1: Write the failing client tests**

`ClientContract` is an abstract test against a local `HttpServer`, as in `GeminiWriterTest`, with these for both providers: `an_answer_is_asked_for_once_with_the_key_and_the_schema`, `a_picture_comes_back_as_base64`, `a_refused_key_is_recognised`, `missing_credit_is_recognised`, `a_busy_provider_is_recognised`, `a_description_that_is_turned_down_is_not_blamed_on_the_key`, `a_provider_that_cannot_be_reached_is_recognised`, `nothing_is_repeated` (exactly one request after a 500).

| Trouble | Gemini | OpenAI |
|---|---|---|
| `KEY_REFUSED` | 401, 400 whose message contains `API key`, or 403 whose message says that the API key is leaked, blocked, expired or invalid | 401 that is not about permissions |
| `NOT_ALLOWED` | other 403 | 400 to 404 with code `missing_scope`, or whose message contains `must be verified`, `insufficient permissions` or `member of an organization`, 401 whose message is about the `IP`, 403 with any code but `misalignment_policy_violation`, or 404 `model_not_found` |
| `NO_BILLING` | 429 whose message contains `limit: 0`, or 400 `FAILED_PRECONDITION` whose message contains `billing` | - |
| `NO_CREDIT` | 402, or 429 whose message contains `credits are depleted` or `spending cap` | 402, or 429 with code `insufficient_quota`, `credit_balance_exhausted`, `organization_spend_limit_exceeded`, `project_spend_limit_exceeded`, `api_key_spend_limit_exceeded` or `organization_usage_limit_exceeded` |
| `DAY_USED_UP` | 429 whose message contains `per_day` or `per day` | 429 whose message contains `per day` |
| `BUSY` | other 429, 503 | other 429, 503 |
| `TURNED_DOWN` | other 4xx | other 4xx |
| `UNREACHABLE` | `ConnectException`, `UnknownHostException` | the same as the cause of `OpenAIIoException` |
| `UNKNOWN` | everything else | everything else |

The table was checked on 2026-12-27.
Google's reference documents 402 for a used up balance.
The 429 texts for a used up balance and for a spending cap come from reports in Google's own forum.
`billing` alone does not mean missing credit: Google's ordinary 429 says "please check your plan and billing details".
OpenAI's reference lists the codes for missing credit, and 403 `misalignment_policy_violation` for a request against its rules.
It does not list `missing_scope` or the 403 "Your organization must be verified to use the model", which has no code. Both come from reports in OpenAI's own forum.
Google's guide on troubleshooting gives 403 for a project that is restricted, has to be verified or has a problem with billing, and says that a new key does not help there.
`limit: 0` for a key without billing comes from reports in Google's forum. Some paid accounts get it too, so the text does not claim that billing is off.
Google's free limit for a day cannot be told from its limit for a minute, because its library passes on only the message. Such a key hears that the painter is busy.

- [ ] **Step 2: Write the failing `KeyApiTest`**

It replaces both `ClientFactory` beans with mocks: `a_key_is_kept_and_only_its_ending_comes_back` (the body does not contain the key), `a_key_the_provider_refuses_is_not_kept` (422, "Gemini doesn't accept this key. Check that you copied all of it and that it may be used."), `when_the_provider_cannot_be_asked_the_earlier_key_stays` (503, "Gemini could not check your key just now, so it was not kept. Try again in a moment."), `a_key_without_credit_is_kept`, `the_choice_needs_a_key` (422), `removing_twice_is_fine`, `nobody_sees_the_sources_of_somebody_else`, `an_assistant_cannot_reach_the_keys` (a token of an assistant gets 401), `a_key_never_reaches_the_log` (`OutputCaptureExtension`).

- [ ] **Step 3: Run both.** Expected: compilation fails.

- [ ] **Step 4: Implement**

- `pom.xml`: add `spring-ai-openai`, managed by the BOM.
- Gemini: `Client.builder().apiKey(key).httpOptions(...)` with `v1beta` and one attempt, as `GeminiClient.once()` does now, then `GoogleGenAiChatModel` and `GoogleGenAiImageModel` with aspect ratio `3:4`.
- OpenAI: one `OpenAIClient` with `maxRetries(0)`, given to `OpenAiChatModel.builder().openAiClient(...)` and `OpenAiImageModel.builder().openAiClient(...)`. `Thinking` becomes `reasoningEffort`, the longest answer `maxCompletionTokens`.
- `close()` closes the SDK client. A client lives for one piece of work, so no key stays in memory.
- Settings `gemumasuta.provider.gemini` and `.openai`, each with `base-url`, `text-model` and `image-model`. `AI_TEXT_MODEL` and `AI_IMAGE_MODEL` keep working for Gemini.
- `check` is limited to 10 seconds. `KEY_REFUSED` and `NOT_ALLOWED` refuse a key, each with its own text. `NO_BILLING`, `NO_CREDIT`, `DAY_USED_UP` and `BUSY` prove that the key is known, so it is kept.
- OpenAI gets each schema without `$schema` and without formats that its guide does not list, such as `int32`, because one of them can make it refuse the whole request. `AnswerSchemaTest` checks every answer against that guide.

- [ ] **Step 5: Run both and `ArchitectureTest`.** Expected: PASS
- [ ] **Step 6: Commit** `Let game masters bring a key for Gemini or OpenAI`

---

### Task 3: Write with the GM's own key

**Files:**
- Create: `assistant/domain/Writers.java`, `assistant/adapter/out/writer/{ClientWriter,ClientWriters}.java`
- Delete: `assistant/adapter/out/gemini/` and its tests, `assistant/domain/DailyLimit.java`
- Modify: `assistant/package-info.java` (add `provider`), `assistant/domain/{Writer,UsageLedger,WriterUnavailableException}.java`, `assistant/application/{Allowance,Availability,AssistantSettings}.java`, `JdbcUsageLedger.java`, `AssistantController.java`, `application.yml`
- Test: `assistant/adapter/out/writer/ClientWriterTest.java`, `AllowanceTest`, `AssistantApiTest`, `LiveDraftsTest`

**Interfaces:**
- Consumes: `AiAccess`, `AiClient`, `Trouble`, `Job.WRITING`
- Produces:

```java
public interface Writers { boolean available(GmId gm); Optional<Writer> of(GmId gm); }
public interface Writer extends AutoCloseable { <T> T write(Assignment<T> assignment); @Override void close(); }
Optional<LocalDate> UsageLedger.take(GmId gm, int calls, int limit);
```

- [ ] **Step 1: Change the tests first**

- `ClientWriterTest` takes over the cases of `GeminiWriterTest` about shape, timeout and charging, with a fake `AiClient`, and adds `a_refused_key_is_named` ("Gemini no longer accepts your key. Replace it in your profile.", free, not repeated) and `missing_credit_is_named` ("Your credit at Gemini is used up. Add some there, or write with another key.", free, not repeated).
- `AllowanceTest`: `one_client_serves_the_whole_piece_of_work_and_is_closed`, `it_is_closed_when_the_work_fails`. The cases about everybody together go.
- `AssistantApiTest`: `without_a_key_of_their_own_nobody_can_ask` (503, "Add a key in your profile to have things written for you. Everything else works without it."), `one_game_masters_key_is_not_used_for_another`.
- `LiveDraftsTest` reads `GEMINI_API_KEY` or `OPENAI_API_KEY` and stores it for its GM, so both can be judged with `-Dassistant.provider=GEMINI|OPENAI`.

- [ ] **Step 2: Run** `./mvnw test -Dtest='ClientWriterTest,AllowanceTest,AssistantApiTest'`. Expected: FAIL
- [ ] **Step 3: Implement.** `Allowance.spend` opens the writer after a place at the desk is taken, and closes it at the end. `GET /assistant` keeps its shape, and `available` now depends on the GM. `daily-calls-together` goes.
- [ ] **Step 4: Run them again.** Expected: PASS
- [ ] **Step 5: Commit** `Write with the game master's own key`

---

### Task 4: Paint with the GM's own key

**Files:**
- Create: `illustration/domain/PortraitPainters.java`, `illustration/adapter/out/painter/{ClientPainter,ClientPainters}.java`
- Delete: `GeminiPortraitPainter.java` and its test
- Modify: `illustration/package-info.java` (add `provider`), `illustration/domain/{PortraitPainter,PaintingAllowance,PaintingFailedException}.java`, `illustration/application/{Studio,Portraits,IllustrationSettings}.java`, `JdbcPaintingAllowance.java`, `IllustrationController.java`, `pom.xml`, `application.yml`, `IllustrationTest.java`, `contract.ts`
- Test: `ClientPainterTest`, `PortraitTest`

**Interfaces:**
- Produces: `Optional<PortraitPainter> PortraitPainters.of(GmId gm, AiProvider wanted)` where `wanted` may be null for the GM's choice, `boolean PaintingAllowance.take(GmId gm, LocalDate day, int each)`, and `POST /campaigns/{id}/people/{id}/portrait?with=GEMINI|OPENAI`, where `with` is optional.

- [ ] **Step 1: Change the tests first**

- `ClientPainterTest` takes over all cases of `GeminiPortraitPainterTest`. `a_provider_that_stalls_is_hung_up_on` runs with the real client of both providers.
- `PortraitTest` adds `a_portrait_can_be_painted_with_the_other_key`, `a_key_that_is_not_there_paints_nothing` (503), `a_refused_key_does_not_count_for_the_day`, `without_a_key_the_gm_learns_both_ways` (503, "Add a key in your profile to have portraits painted, or upload a picture you already have.").

- [ ] **Step 2: Run** `./mvnw test -Dtest='ClientPainterTest,PortraitTest'`. Expected: FAIL
- [ ] **Step 3: Implement.** The messages for `KEY_REFUSED` and `NO_CREDIT` are those of Task 3, with "paint" instead of "write". All troubles except `UNKNOWN` are free. `paintings-per-day-together` goes. Replace the two Google starters in `pom.xml` with `spring-ai-client-chat`, `spring-ai-google-genai` and `spring-ai-google-genai-image`, and remove `spring.ai.google.genai` from all three `application*.yml`, because no model exists without a GM any more.
- [ ] **Step 4: Run them again.** Expected: PASS
- [ ] **Step 5: Commit** `Paint with the game master's own key`

---

### Task 5: Bring a portrait made elsewhere

**Files:**
- Create: `illustration/application/UploadedPictures.java`
- Modify: `PlacePictures.java`, `Portraits.java`, `IllustrationController.java`, `contract.ts`
- Test: `PortraitTest`, `PlacePicturesTest`

**Interfaces produced:**
- `Painting UploadedPictures.accept(byte[] content)`, with the size check, the redrawing and the lock that `PlacePictures` has now. `PlacePictures.darkened` shares that lock.
- `PUT /campaigns/{id}/people/{id}/portrait`, JPEG or PNG, answers `Person`.
- `GET /campaigns/{id}/people/{id}/portrait/description` answers `{ text: string }`, the result of `PortraitDescription.of`.

- [ ] **Step 1: Add the failing tests** to `PortraitTest`: `an_uploaded_picture_becomes_the_portrait`, `it_replaces_a_painted_one_like_a_new_painting_would`, `it_is_redrawn_so_nothing_hidden_stays_in_the_file`, `what_is_no_picture_is_refused` (422), `a_picture_over_8_mb_is_refused` (422), `uploading_needs_no_key_and_does_not_count_for_the_day`, `another_gm_can_neither_upload_nor_read_the_description` (404), `the_description_is_what_the_painter_gets`, `the_description_leaves_out_name_and_secrets`.
- [ ] **Step 2: Run** `./mvnw test -Dtest='PortraitTest,PlacePicturesTest'`. Expected: the new ones FAIL
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run them again.** Expected: PASS
- [ ] **Step 5: Commit** `Let game masters bring a portrait of their own`

---

### Task 6: The screens

**Files:**
- Create: `frontend/src/api/ai.ts`, `frontend/src/features/profile/Sources.tsx`, `frontend/src/ui/preparePicture.ts` (moved from `features/scene/picture.ts`), `frontend/e2e/own-keys.spec.ts`
- Modify: `api/{keys,illustration}.ts`, `features/profile/index.tsx`, `features/people/PortraitStudio.tsx`, `features/scene/PlacePicture.tsx`, `writing/WritingHelp.tsx`, `features/afterwards/index.tsx`, `test/server.ts`
- Test: `picture.test.ts`, `own-keys.spec.ts`

**Interfaces produced:** `useAiSources()`, `useKeepKey()`, `useRemoveKey()`, `useChooseSources()`. Each change also refreshes `keys.assistant`. `usePaintPortrait` takes an optional `with`. `useUploadPortrait`, `usePortraitDescription`. `preparePicture(file, proportions?)` cuts only when proportions are given.

- [ ] **Step 1: Write the failing tests**

- `picture.test.ts`: `without proportions nothing is cut`, for 1000 by 4000 and 4000 by 1000.
- `own-keys.spec.ts`, against the fake server, in every size of `SIZES`, with `expectNoSidewaysScroll`, `expectComfortableTargets` and `picture`: add a key and see only its ending; a refused key stays in the field with the reason beneath it; the choice appears with the second key; removing asks first; paint with the other one; without a key a person offers "Upload a picture", "Copy the description" and a link to the profile, and no button to paint; upload a portrait; writing help without a key links to the profile.

- [ ] **Step 2: Run** `pnpm test` and `pnpm exec playwright test own-keys` in `frontend/`. Expected: FAIL

- [ ] **Step 3: Implement**

Exact words:

| Where | Text |
|---|---|
| Heading in the profile, with the id `sources` | Your picture and writing sources |
| Beneath it | Portraits are painted and texts are written with your own key. Whoever made the key bills you for each use, apart from any subscription you have there. |
| Links | Make a key at Google AI Studio (`https://aistudio.google.com/apikey`), Make a key at OpenAI (`https://platform.openai.com/api-keys`) |
| Note for Gemini | Google may ask you to turn on billing before it paints. |
| Note for OpenAI | OpenAI may ask you to verify your organisation before it paints. |
| Without a key, at a portrait | Paint it with your own key, or have it made in the Gemini app or ChatGPT and upload it here. |
| Without a key, at writing help | Add a key in your profile to have things written for you. Everything can be written by hand. |

The key field is `type="password"` with `autoComplete="off"`, and is emptied once the key is kept.
With two keys, "Paint a portrait" gets a menu with "Paint with Gemini" and "Paint with OpenAI", built like `ProfileMenu`.
The fake server starts with a Gemini key, so existing flows stay as they are.

- [ ] **Step 4: Run, at the same time,** `pnpm check` and `pnpm e2e`. Expected: PASS. Look at every new picture and correct what is off.
- [ ] **Step 5: Commit** `Choose who paints and writes in the profile`

---

### Task 7: Records, the whole check, and going live

**Files:**
- Create: `docs/adr/016-game-masters-bring-their-own-ai.md`
- Modify: `docs/adr/README.md`, `docs/adr/{005,008}-*.md` (a line that points to 016), `docs/architecture/overview.md`, `docs/going-live.md`, `README.md`

- [ ] **Step 1: Write the record.** It holds the context `provider`, why it hands out clients and not keys, encryption with a secret outside the database, why no gateway, what happens when the secret is lost (every GM adds their key again), and that deleting an account must delete its keys.
- [ ] **Step 2: Update the tables.** `provider` uses `shared`. `assistant` and `illustration` may use `provider`. `GEMINI_API_KEY`, `AI_DAILY_CALLS_TOGETHER` and `PAINTINGS_PER_DAY_TOGETHER` go. `AI_KEYS_SECRET` comes, made with `openssl rand -base64 32`, and the application refuses to start without it.
- [ ] **Step 3: Run, at the same time,** `./mvnw clean verify` and, in `frontend/`, `pnpm check`. Then `pnpm e2e`. Expected: PASS. `grep -rn 'GEMINI_API_KEY\|ogether' src docs/going-live.md README.md` finds only `LiveDraftsTest` and unrelated words.
- [ ] **Step 4: Try it for real,** locally, with a key that Gabriel provides for each provider: add it, paint, write a scene, revoke it, and read the message. Pictures that come back must be portrait format.
- [ ] **Step 5: Commit** `Record why game masters bring their own AI`
- [ ] **Step 6: Review the whole change** with a front tier model, and fix what it finds.
- [ ] **Step 7: Go live.** Gabriel sets `AI_KEYS_SECRET` on Railway first. Only then push `main`. After `/actuator/health` answers `UP` and a key works in production, Gabriel removes `GEMINI_API_KEY` and the two shared limits from Railway.
