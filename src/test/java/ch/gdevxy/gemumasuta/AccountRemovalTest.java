package ch.gdevxy.gemumasuta;

import static ch.gdevxy.gemumasuta.suggestion.Samples.onlyPerson;
import static ch.gdevxy.gemumasuta.suggestion.Samples.wholeStory;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.Writers;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.bookshelf.BookPress;
import ch.gdevxy.gemumasuta.bookshelf.Reader;
import ch.gdevxy.gemumasuta.bookshelf.application.Arrivals;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.identity.PublishedDocuments;
import ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow;
import ch.gdevxy.gemumasuta.identity.application.Farewell;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.application.WaysToSignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.identity.domain.SignInPictures;
import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainters;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.provider.domain.KeyRings;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.suggestion.application.Arrival;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.StreamSupport;
import javax.imageio.ImageIO;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.session.Session;
import org.springframework.session.SessionRepository;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Whoever adds a table for a game master fills it here, and removes from it when an account goes. */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestDatabase.class, PublishedDocuments.class, Reader.class})
@ActiveProfiles("test")
class AccountRemovalTest {

	private static final Duration LATER = Duration.ofHours(2);
	private static final List<String> NOBODYS = List.of("public.flyway_schema_history", "identity.assistant_registration");

	@Autowired
	private MockMvc http;
	@Autowired
	private JsonMapper json;
	@Autowired
	private JdbcClient database;
	@Autowired
	private Reader reader;
	@Autowired
	private SignIn signIn;
	@Autowired
	private WaysToSignIn ways;
	@Autowired
	private SignInPictures faces;
	@Autowired
	private Farewell farewell;
	@Autowired
	private SessionRepository<? extends Session> sessions;
	@Autowired
	private KeyRings keys;
	@Autowired
	private Arrival suggestions;
	@Autowired
	private DataSource dataSource;
	@MockitoSpyBean
	private PictureFiles pictures;
	@MockitoSpyBean
	private BookFiles books;
	@Autowired
	private Gallery gallery;
	@Autowired
	private Arrivals arrivals;
	@MockitoSpyBean
	private PictureEditor editor;
	@MockitoBean
	private PortraitPainters painters;
	@MockitoBean
	private Writers writers;

	private GmId gm;
	private GmId other;

	@BeforeEach
	void two_game_masters_with_somebody_who_paints_and_writes() {
		gm = account("Nova");
		other = account("Kestrel");
		var painter = mock(PortraitPainter.class);
		when(painter.paint(any())).thenAnswer(_ -> new Painting(picture("png"), ImageFormat.PNG));
		when(painters.of(any())).thenReturn(Optional.of(painter));
		var writer = mock(Writer.class);
		when(writer.write(any())).thenReturn(new Answers.Questions(List.of(new Answers.Question("Who is lying?", List.of("Ada")))));
		when(writers.of(any())).thenReturn(Optional.of(writer));
	}

	@Test
	void nothing_of_a_deleted_account_remains() throws Exception {
		var shared = new BookPress().page("Kettles", "A kettle whistles " + UUID.randomUUID()).print();
		var mine = fill(gm, shared);
		var theirs = fill(other, shared);
		assertThat(tablesWith(gm)).as("a table nobody fills here").containsAll(tablesOfGameMasters());
		assertThat(mine.sharedFile()).isEqualTo(theirs.sharedFile());
		var before = rowsOf(other);

		call(gm, HttpMethod.DELETE, "/me", null);

		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(tablesWith(gm)).containsExactly("identity.removed_account"));
		farewell.sweep(Instant.now().plus(LATER));
		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(tablesWith(gm)).isEmpty());
		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(mine.pictures()).allSatisfy(picture -> assertThat(pictures.read(picture)).isEmpty()));
		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(isStored(mine.ownFile())).isFalse());

		assertThat(rowsOf(other)).isEqualTo(before);
		assertThat(theirs.pictures()).allSatisfy(picture -> assertThat(pictures.read(picture)).isPresent());
		assertThat(isStored(theirs.sharedFile())).isTrue();
		assertThat(isStored(theirs.ownFile())).isTrue();
		assertThat(reader.search(other.value().toString(), "whistles").getResponse().getContentAsString()).contains("\"Kettles\"");

		farewell.close(other);
		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(tablesWith(other)).containsExactly("identity.removed_account"));
		farewell.sweep(Instant.now().plus(LATER));
		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> {
			gallery.clearDiscarded(Instant.now().plus(LATER));
			arrivals.clearOld(Instant.now().plus(LATER));
			assertThat(tables()).filteredOn(table -> !NOBODYS.contains(table))
					.allSatisfy(table -> assertThat(database.sql("SELECT count(*) FROM " + table).query(Integer.class).single()).as(table).isZero());
		});
		assertThat(isStored(theirs.sharedFile())).isFalse();
	}

	/** The storage can be slow, and an account can have so many files that nobody else would get a connection. */
	@Test
	void no_database_connection_is_held_while_the_storage_deletes_files() throws Exception {
		var files = new ArrayList<UUID>();
		for (int story = 0; story < 2; story++) {
			var campaign = post(gm, "/samples/berth-nine", Map.of()).get("campaignId").asString();
			files.add(UUID.fromString(json.readTree(send(gm, "/campaigns/" + campaign + "/pictures", picture("jpg"))).get("id").asString()));
		}
		files.add(fileOf(reader.add(gm.value().toString(), new BookPress().page("Kettles", "A kettle " + gm.value()).print(), "Kettles")));
		var heldForFile = new ConcurrentHashMap<UUID, Boolean>();
		org.mockito.stubbing.Answer<?> watched = call -> {
			heldForFile.merge(call.getArgument(0), TransactionSynchronizationManager.hasResource(dataSource), Boolean::logicalOr);
			return call.callRealMethod();
		};
		doAnswer(watched).when(pictures).delete(any());
		doAnswer(watched).when(books).delete(any(), any());

		farewell.close(gm);

		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(heldForFile).containsKeys(files.toArray(UUID[]::new)));
		assertThat(heldForFile).doesNotContainValue(true);
		farewell.close(other);
		farewell.sweep(Instant.now().plus(LATER));
	}

	@Test
	void what_was_still_being_painted_goes_with_the_sweep() throws Exception {
		var story = post(gm, "/samples/berth-nine", Map.of()).get("campaignId").asString();
		var person = get(gm, "/campaigns/" + story).get("people").get(0).get("id").asString();
		var begun = new CountDownLatch(1);
		var goOn = new CountDownLatch(1);
		var painter = painters.of(gm);
		doAnswer(_ -> {
			begun.countDown();
			assertThat(goOn.await(30, TimeUnit.SECONDS)).isTrue();
			return painter;
		}).when(painters).of(gm);

		try (var background = Executors.newVirtualThreadPerTaskExecutor()) {
			var painting = background.submit(() -> perform(gm, HttpMethod.POST, "/campaigns/" + story + "/people/" + person + "/portrait", Map.of()));
			assertThat(begun.await(10, TimeUnit.SECONDS)).isTrue();
			farewell.close(gm);
			await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> assertThat(tablesWith(gm)).containsExactly("identity.removed_account"));
			goOn.countDown();
			assertThat(painting.get(10, TimeUnit.SECONDS).status()).isEqualTo(404);
		}
		assertThat(tablesWith(gm)).contains("illustration.painting_allowance");

		farewell.sweep(Instant.now().plus(LATER));

		await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> assertThat(tablesWith(gm)).isEmpty());
		farewell.close(other);
		farewell.sweep(Instant.now().plus(LATER));
	}

	@Test
	void a_picture_that_arrived_after_its_story_went_goes_with_the_sweep() throws Exception {
		var story = post(gm, "/samples/berth-nine", Map.of()).get("campaignId").asString();
		var begun = new CountDownLatch(1);
		var goOn = new CountDownLatch(1);
		doAnswer(call -> {
			begun.countDown();
			assertThat(goOn.await(30, TimeUnit.SECONDS)).isTrue();
			return call.callRealMethod();
		}).when(editor).redraw(any());

		UUID picture;
		try (var background = Executors.newVirtualThreadPerTaskExecutor()) {
			var upload = background.submit(() -> send(gm, "/campaigns/" + story + "/pictures", picture("jpg")));
			assertThat(begun.await(30, TimeUnit.SECONDS)).isTrue();
			farewell.close(gm);
			await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(tablesWith(gm)).containsExactly("identity.removed_account"));
			goOn.countDown();
			picture = UUID.fromString(json.readTree(upload.get(30, TimeUnit.SECONDS)).get("id").asString());
		}
		assertThat(tablesWith(gm)).contains("illustration.picture");

		farewell.sweep(Instant.now().plus(LATER));

		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(tablesWith(gm)).isEmpty());
		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(pictures.read(picture)).isEmpty());
		farewell.close(other);
		farewell.sweep(Instant.now().plus(LATER));
	}

	private record Belongings(UUID sharedFile, UUID ownFile, List<UUID> pictures) {
	}

	private record Answer(int status, String content) {
	}

	private Belongings fill(GmId who, byte[] sharedBook) throws Exception {
		signedIn(sessions, who);
		var another = new ExternalIdentity("another", UUID.randomUUID().toString());
		assertThat(ways.connect(who, another, new Account.Profile("Nova", null))).isEqualTo(WaysToSignIn.Outcome.CONNECTED);
		faces.keep(another, picture("jpg"));
		signIn.change(who, "Nova", null, null, "another");
		var flow = new AssistantFlow(http);
		flow.renew(AssistantFlow.clientOf(AssistantFlow.CLAUDE), flow.connect(AssistantFlow.CLAUDE, who).refresh());
		keys.put(who, AiProvider.GEMINI, ApiKey.typed("an-invented-key-for-tests"));
		keys.wish(who, Map.of(Job.PAINTING, AiProvider.GEMINI));

		var shared = reader.addAndRead(who.value().toString(), sharedBook, "Kettles");
		var own = reader.addAndRead(who.value().toString(), new BookPress().page("Ladles", "A ladle " + who.value()).print(), "Ladles");
		reader.upload(who.value().toString(), new BookPress().page("Ropes", "A rope " + who.value()).print(), "Ropes");

		var sample = post(who, "/samples/berth-nine", Map.of());
		var story = sample.get("campaignId").asString();
		var campaign = "/campaigns/" + story;
		post(who, campaign + "/facts", Map.of("text", "The kettle whistles", "origin", "INVENTED"));
		post(who, campaign + "/pins", Map.of("bookId", shared, "page", 1, "title", "Whistling"));
		var person = get(who, campaign).get("people").get(0).get("id").asString();
		var portrait = post(who, campaign + "/people/" + person + "/portrait", Map.of()).get("portraitId").asString();
		var place = json.readTree(send(who, campaign + "/pictures", picture("jpg"))).get("id").asString();
		var player = get(who, campaign).get("campaign").get("party").get(0).get("id").asString();
		var face = json.readTree(send(who, HttpMethod.PUT, campaign + "/players/" + player + "/portrait", picture("jpg"))).get("party").get(0).get("portraitId").asString();
		post(who, "/assistant/questions", Map.of("game", "shadowrun-6e", "idea", "Kettles"));
		suggestions.person(who, "Claude", new CampaignId(UUID.fromString(story)), onlyPerson("Mira"));
		suggestions.story(who, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory());
		fight(who, sample.get("sessionId").asString());
		return new Belongings(fileOf(shared), fileOf(own), List.of(UUID.fromString(portrait), UUID.fromString(place), UUID.fromString(face)));
	}

	private void fight(GmId who, String sessionId) throws Exception {
		var evening = "/evenings/" + post(who, "/sessions/" + sessionId + "/evening", Map.of()).get("id").asString();
		var scenes = get(who, "/sessions/" + sessionId).get("scenes");
		var scene = StreamSupport.stream(scenes.spliterator(), false).filter(one -> !one.get("fight").isNull()).findFirst().orElseThrow();
		var battle = post(who, evening + "/battle", Map.of("sceneId", scene.get("id").asString()));
		post(who, "/battles/" + battle.get("id").asString() + "/hide", Map.of("combatantId", battle.get("combatants").get(0).get("id").asString(), "hidden", true));
	}

	private GmId account(String name) {
		return signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile(name, null)).id();
	}

	private static <S extends Session> void signedIn(SessionRepository<S> sessions, GmId who) {
		var session = sessions.createSession();
		session.setAttribute("SPRING_SECURITY_CONTEXT", new SecurityContextImpl(UsernamePasswordAuthenticationToken.authenticated(who.value().toString(), null, List.of())));
		sessions.save(session);
	}

	private UUID fileOf(String book) {
		return database.sql("SELECT file_id FROM bookshelf.book WHERE id = :id").param("id", UUID.fromString(book)).query(UUID.class).single();
	}

	private boolean isStored(UUID file) {
		try (var content = books.read(file, 0, 1)) {
			return content.read() >= 0;
		} catch (IOException | RuntimeException _) {
			return false;
		}
	}

	private List<String> tables() {
		return database.sql("""
				SELECT table_schema || '.' || table_name FROM information_schema.tables
				WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema') ORDER BY 1""").query(String.class).list();
	}

	private List<String> tablesOfGameMasters() {
		return database.sql("""
				SELECT DISTINCT table_schema || '.' || table_name FROM information_schema.columns
				WHERE column_name IN ('gm_id', 'owner_id', 'account_id') AND table_schema NOT IN ('pg_catalog', 'information_schema')""").query(String.class).list();
	}

	private List<String> tablesWith(GmId who) {
		return List.copyOf(rowsOf(who).keySet());
	}

	/** Whole rows, with the id as text or within bytes. */
	private Map<String, List<String>> rowsOf(GmId who) {
		var found = new TreeMap<String, List<String>>();
		for (var table : tables()) {
			var rows = database.sql("""
					SELECT whole_row::text FROM %s AS whole_row
					WHERE whole_row::text LIKE '%%' || :id || '%%' OR whole_row::text LIKE '%%' || encode(convert_to(:id, 'UTF8'), 'hex') || '%%' ORDER BY 1"""
					.formatted(table)).param("id", who.value().toString()).query(String.class).list();
			if (!rows.isEmpty()) {
				found.put(table, rows);
			}
		}
		return found;
	}

	private static byte[] picture(String format) throws IOException {
		var content = new ByteArrayOutputStream();
		ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), format, content);
		return content.toByteArray();
	}

	private JsonNode get(GmId who, String path) throws Exception {
		return json.readTree(call(who, HttpMethod.GET, path, null));
	}

	private JsonNode post(GmId who, String path, Object body) throws Exception {
		return json.readTree(call(who, HttpMethod.POST, path, body));
	}

	private String call(GmId who, HttpMethod method, String path, Object body) throws Exception {
		var answer = perform(who, method, path, body);
		assertThat(answer.status()).as(path + " " + answer.content()).isBetween(200, 299);
		return answer.content();
	}

	private Answer perform(GmId who, HttpMethod method, String path, Object body) throws Exception {
		var request = MockMvcRequestBuilders.request(method, "/api" + path).with(user(who.value().toString())).with(csrf());
		if (body != null) {
			request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		}
		var response = http.perform(request).andReturn().getResponse();
		return new Answer(response.getStatus(), response.getContentAsString());
	}

	private String send(GmId who, String path, byte[] picture) throws Exception {
		return send(who, HttpMethod.POST, path, picture);
	}

	private String send(GmId who, HttpMethod method, String path, byte[] picture) throws Exception {
		var response = http.perform(MockMvcRequestBuilders.request(method, "/api" + path).with(user(who.value().toString())).with(csrf())
				.contentType(MediaType.IMAGE_JPEG).content(picture)).andReturn().getResponse();
		assertThat(response.getStatus()).as(response.getContentAsString()).isBetween(200, 299);
		return response.getContentAsString();
	}
}
