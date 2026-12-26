# Private Picture Storage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep production pictures in the private R2 bucket `gemumasuta-pictures`, reachable only by the backend.

**Architecture:** `PictureFiles` stays the port. A second adapter, `BucketPictureFiles`, speaks S3 next to `DiskPictureFiles`, and one configuration class picks between them from the settings. Addresses, controllers and the frontend do not change.

**Tech Stack:** Java 25, Spring Boot 4.2, AWS SDK for Java 2.61.7 (`s3`), Testcontainers with SeaweedFS.

**Spec:** `docs/superpowers/specs/2026-12-26-private-picture-storage-design.md`

## Global Constraints

- Work on the branch `private-picture-storage`, never directly on `main`: a push to `main` deploys.
- Commit messages carry no co-author line.
- Never use the em dash. Java uses tabs, records for values, constructor injection, package-private by default. Tests are snake_case, without sleeping.
- Production uses the bucket `gemumasuta-pictures` at `https://8377711659499fd311a7f677fa37955d.r2.cloudflarestorage.com`, region `auto`, with `R2_ACCESS_KEY` and `R2_SECRET_KEY`.
- Keys never enter the repository, a log or an error message.
- A missing picture is "not found". A refused or unreachable store is an error.
- `src/main` below means `src/main/java/ch/gdevxy/gemumasuta`, and `src/test` means `src/test/java/ch/gdevxy/gemumasuta`.

## Review Focus

- The store is down during an upload: the original error is reported, and what was left behind is cleaned up later (Task 1).
- `R2_ACCESS_KEY` or `R2_SECRET_KEY` is absent or empty: the application refuses to start and names the variable (Task 2).
- The store never answers: the request ends after a limit instead of hanging (Task 2).
- The keys are wrong: an error, not "not found" (Task 2).
- The bucket does not exist: an error, not "not found" (Task 2).

---

### Task 1: A failed upload cleans up after itself

Today `Gallery.hang` removes the picture when writing fails.
With a remote store that removal fails as well, which hides the first error and leaves a record that nothing ever cleans up.

**Files:**
- Modify: `src/main/illustration/application/Gallery.java` (`hang`)
- Test: `src/test/illustration/application/GalleryTest.java` (new, plain Mockito mocks of `Pictures` and `PictureFiles`, no Spring)

**Interfaces:**
- Consumes: `Pictures.markReplaced(UUID)`, which makes the hourly clean-up remove a picture after a day.
- Produces: no signature changes.

- [ ] **Step 1: Write the failing tests**

```java
@Test
void a_failed_upload_leaves_nothing_behind() {
	doThrow(new IllegalStateException("write")).when(files).write(any(), any());
	assertThatThrownBy(this::hang).hasMessage("write");
	verify(pictures).remove(any());
	verify(pictures, never()).markReplaced(any());
}

@Test
void a_picture_that_cannot_be_removed_after_a_failed_upload_is_left_to_the_clean_up() {
	doThrow(new IllegalStateException("write")).when(files).write(any(), any());
	doThrow(new IllegalStateException("delete")).when(files).delete(any());
	assertThatThrownBy(this::hang).hasMessage("write")
			.satisfies(e -> assertThat(e.getSuppressed()).singleElement().extracting(Throwable::getMessage).isEqualTo("delete"));
	verify(pictures).markReplaced(any());
	verify(pictures, never()).remove(any());
}
```

`hang()` calls `gallery.hang(gm, campaign, null, new Painting(...))` with a small PNG painting.

- [ ] **Step 2: Run** `./mvnw test -Dtest=GalleryTest`. Expected: the second test fails with the message "delete".
- [ ] **Step 3: Implement.** In the `catch` of `hang`, when `remove(picture)` throws, add that error as suppressed to the first one and call `pictures.markReplaced(picture.id())`. Always rethrow the first error.
- [ ] **Step 4: Run** `./mvnw test -Dtest='GalleryTest,PortraitTest,PlacePictureTest'`. Expected: PASS.
- [ ] **Step 5: Commit** as `Clean up after an upload that failed halfway`.

---

### Task 2: Pictures live in a folder or in a bucket

**Files:**
- Modify: `pom.xml`: property `aws-sdk.version` `2.61.7`, import `software.amazon.awssdk:bom`, dependency `software.amazon.awssdk:s3`
- Create, in `src/main/illustration/adapter/out/files/`: `PictureStorageSettings.java`, `PictureStorage.java`, `BucketPictureFiles.java`
- Modify: `DiskPictureFiles.java` in the same folder, `src/main/illustration/application/IllustrationSettings.java`
- Modify: `src/main/resources/application.yml`, `application-local.yml`, `application-production.yml`, `src/test/resources/application-test.yml`
- Test, new, in `src/test/illustration/adapter/out/files/`: `PictureFilesContract.java`, `DiskPictureFilesTest.java`, `BucketPictureFilesTest.java`, `PictureStorageSettingsTest.java`
- Test, modify: `ArchitectureTest.java`, `PortraitTest.java`, `GeminiPortraitPainterTest.java`. Delete `IllustrationSettingsTest.java`, whose cases move to `PictureStorageSettingsTest`

**Interfaces:**

```java
@ConfigurationProperties("gemumasuta.illustration.storage")
record PictureStorageSettings(Path directory, Bucket bucket) {
	record Bucket(URI endpoint, @DefaultValue("auto") String region, String name, String accessKey, String secretKey,
			@DefaultValue("20s") Duration timeout) {}
}

@Configuration(proxyBeanMethods = false)
class PictureStorage {
	@Bean
	PictureFiles pictureFiles(PictureStorageSettings settings)
}

class BucketPictureFiles implements PictureFiles, AutoCloseable {
	BucketPictureFiles(PictureStorageSettings.Bucket bucket)
}

class DiskPictureFiles implements PictureFiles { // no longer a @Component
	DiskPictureFiles(Path directory)
}

public record IllustrationSettings(int paintingsPerDay, int paintingsPerDayTogether, Duration paintingTimeout) // defaults unchanged
```

- [ ] **Step 1: Write the contract**, an abstract class with `abstract PictureFiles files()`, extended by both adapter tests:

```java
@Test void what_was_written_can_be_read()                  // read(id) contains the exact bytes
@Test void writing_again_replaces_the_picture()            // read(id) contains the second bytes
@Test void a_picture_nobody_wrote_is_absent()              // read(random) is empty
@Test void a_deleted_picture_is_gone()                     // read(id) is empty after delete(id)
@Test void deleting_a_picture_that_is_gone_does_nothing()  // delete(random) does not throw
```

`DiskPictureFilesTest` uses `@TempDir`.

- [ ] **Step 2: Write `BucketPictureFilesTest`** against one static container.
  Use the image `chrislusf/seaweedfs@sha256:4e61d15fd35994cb1e43e1e553dff106794841fd9a99ade2fc8c8bfce4d7872d`, its command, its identities file and its wait strategy exactly as in `S3CompatibleStoreTest` of the neighbouring repository `axonia` (`backend/core/src/test/java/dev/axonia/media/configuration/`).
  The test creates the bucket `pictures` with an admin `S3Client`, region `us-east-1`, path style.
  Besides the contract:

```java
@Test void wrong_keys_are_an_error_and_not_a_missing_picture()     // read throws S3Exception with statusCode() 403
@Test void a_missing_bucket_is_an_error_and_not_a_missing_picture() // name "no-such-bucket": read throws S3Exception
@Test void a_store_that_never_answers_is_given_up_on()
	// endpoint is a ServerSocket nobody accepts from, timeout 300ms: read throws ApiCallTimeoutException within 5s
```

If SeaweedFS answers a missing bucket with 403 instead of `NoSuchBucket`, the assertion stays: any `S3Exception` that reaches the caller is right.

- [ ] **Step 3: Write `PictureStorageSettingsTest`** with `ApplicationContextRunner` and `PictureStorage` plus `@EnableConfigurationProperties(PictureStorageSettings.class)`:

```java
@Test void the_application_refuses_to_start_without_a_place_for_pictures()   // no settings: root cause contains "no place to keep pictures"
@Test void the_application_refuses_to_start_with_two_places_for_pictures()   // directory and bucket: root cause contains "either"
@Test void a_directory_is_enough()                                           // bean is a DiskPictureFiles
@Test void production_keeps_pictures_in_the_private_bucket()
	// ConfigDataApplicationContextInitializer, spring.profiles.active=production, both keys set:
	// bean is a BucketPictureFiles, bucket().name() is "gemumasuta-pictures",
	// bucket().endpoint() is the address from the Global Constraints, directory() is null
@ParameterizedTest @ValueSource(strings = {"R2_ACCESS_KEY", "R2_SECRET_KEY"})
void production_refuses_to_start_without_a_key(String missing)               // that variable empty: root cause contains its name
@Test void the_keys_are_never_printed()                                      // settings.toString() contains neither key
```

- [ ] **Step 4: Run** `./mvnw test -Dtest='DiskPictureFilesTest,BucketPictureFilesTest,PictureStorageSettingsTest'`. Expected: compilation fails, because the types do not exist.
- [ ] **Step 5: Implement the settings and `PictureStorage`.**
  Exactly one of `directory` and `bucket` must be set.
  Messages: `There is no place to keep pictures. Set gemumasuta.illustration.storage.directory or .bucket`, and `Pictures live either in a directory or in a bucket, not in both`.
  `Bucket` refuses a missing endpoint or name by property name, and a blank key with `R2_ACCESS_KEY is missing` or `R2_SECRET_KEY is missing`.
  It overrides `toString()` to leave out both keys.
- [ ] **Step 6: Implement `BucketPictureFiles`.**
  Build the `S3Client` with `endpointOverride`, the region, `forcePathStyle(true)`, static credentials, and `apiCallTimeout(timeout)`.
  The object key is `picture.toString()`.
  Read with `getObjectAsBytes` and turn only `NoSuchKeyException` into an empty result.
  `close()` closes the client, and Spring calls it at shutdown.
- [ ] **Step 7: Move the configuration.**
  - `application.yml`: remove `directory: ${PICTURES_DIRECTORY}`.
  - `application-local.yml`: `illustration.storage.directory: .local/pictures`, so existing local pictures stay visible.
  - `application-test.yml`: `illustration.storage.directory: target/pictures`.
  - `application-production.yml`, instead of the volume:

```yaml
  illustration.storage.bucket:
    endpoint: https://8377711659499fd311a7f677fa37955d.r2.cloudflarestorage.com
    name: gemumasuta-pictures
    access-key: ${R2_ACCESS_KEY:}
    secret-key: ${R2_SECRET_KEY:}
```

- [ ] **Step 8: Adapt the existing tests.**
  `GeminiPortraitPainterTest` drops the path argument.
  `PortraitTest` takes `@Value("${gemumasuta.illustration.storage.directory}") Path directory` instead of `IllustrationSettings`.
  `ArchitectureTest.the_domain_knows_no_framework` also forbids `software.amazon..`.
- [ ] **Step 9: Run** the command of step 4 again. Expected: PASS.
- [ ] **Step 10: Run** `./mvnw clean verify`. Expected: BUILD SUCCESS, without new compiler warnings.
- [ ] **Step 11: Commit** as `Keep production pictures in a private bucket`.

---

### Task 3: The documentation says so

**Files:**
- Create: `docs/adr/011-pictures-in-a-private-bucket.md`
- Modify: `docs/adr/README.md`, `docs/adr/008-portraits-on-request.md`, `docs/adr/010-production.md`, `docs/going-live.md`, `docs/architecture/overview.md`

- [ ] **Step 1: Write record 011** in the shape of 010 (Status, Context, Decision, Consequences), from the spec.
  It says that it replaces the picture decision of 010, that whoever has the random link can open a picture, and that a lost bucket is not covered by the database's backups.
- [ ] **Step 2: Point to it.** Add it to the README list. In 008, "decided in" points to 011. In 010, mark the volume decision as replaced by 011, and correct the consequences: only live table updates and the limit on simultaneous requests still require a single instance.
- [ ] **Step 3: Update `going-live.md`.**
  Remove the volume from step 4.
  Before it, add a step to create the bucket `gemumasuta-pictures` in Western Europe, without a jurisdiction, without a public domain and with `r2.dev` access off, and to give the keys read and write access to its objects.
  Correct every reference to a step number.
  Add `R2_ACCESS_KEY`, `R2_SECRET_KEY` to the table of variables: "The keys to the private bucket for pictures. The application refuses to start without them".
- [ ] **Step 4: Update `overview.md`**: outgoing adapters are "database, AI provider, file storage".
- [ ] **Step 5: Run** `grep -rnE "PICTURES_DIRECTORY|RAILWAY_VOLUME" . --include='*.md' --include='*.yml' --include='*.java' --exclude-dir=node_modules --exclude-dir=target --exclude-dir=superpowers`. Expected: no output.
- [ ] **Step 6: Commit**, with the spec and this plan, as `Describe where pictures live`.

---

## Before merging to `main`

These steps need the owner, because a merge deploys.

- [ ] The bucket `gemumasuta-pictures` exists in Western Europe, without a jurisdiction, without public access.
- [ ] The keys behind `R2_ACCESS_KEY` and `R2_SECRET_KEY` may read and write its objects, and both are set on the version 2 service on Railway.
- [ ] After the deployment: upload a picture, see it, deploy again, and see it still.
- [ ] Only then remove `PICTURES_DIRECTORY` and any volume from Railway. Pictures stored there before are not moved.
