package ch.gdevxy.gemumasuta;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doThrow;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import ch.gdevxy.gemumasuta.bookshelf.BookPress;
import ch.gdevxy.gemumasuta.bookshelf.Reader;
import ch.gdevxy.gemumasuta.bookshelf.application.Arrivals;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.identity.application.Farewell;
import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.illustration.application.PortraitWall;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** With a database user that is no superuser. Whatever fails, and wherever the program ends, no file stays that nobody has. */
@SpringBootTest
@AutoConfigureMockMvc
@Import({LeftoverFilesTest.RestrictedDatabase.class, Reader.class})
@ActiveProfiles("test")
class LeftoverFilesTest {

	private static final Duration MUCH_LATER = Duration.ofDays(30);

	@Autowired
	private MockMvc http;
	@Autowired
	private JsonMapper json;
	@Autowired
	private JdbcClient database;
	@Autowired
	private Gallery gallery;
	@Autowired
	private PortraitWall wall;
	@Autowired
	private Arrivals arrivals;
	@Autowired
	private Farewell farewell;
	@Autowired
	private Reader reader;
	@MockitoSpyBean
	private PictureFiles pictureFiles;
	@MockitoSpyBean
	private BookFiles bookFiles;
	@MockitoSpyBean
	private Pictures pictures;
	@MockitoSpyBean
	private Worlds worlds;

	private final String gm = UUID.randomUUID().toString();
	private final List<UUID> written = new CopyOnWriteArrayList<>();
	private String campaign;
	private String person;

	@BeforeEach
	void a_story_with_somebody_in_it() throws Exception {
		campaign = "/campaigns/" + ask(HttpMethod.POST, "/samples/berth-nine").get("campaignId").asString();
		person = campaign + "/people/" + ask(HttpMethod.GET, campaign).get("people").get(0).get("id").asString();
		doAnswer(call -> {
			call.callRealMethod();
			written.add(call.getArgument(0));
			return null;
		}).when(pictureFiles).write(any(), any());
	}

	@Test
	void nothing_in_the_database_hides_rows_from_a_thread_without_a_game_master() {
		assertThat(database.sql("SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname = current_user").query(Boolean.class).single()).isFalse();
		assertThat(database.sql("SELECT relname FROM pg_class WHERE relrowsecurity OR relforcerowsecurity").query(String.class).list()).isEmpty();
		assertThat(database.sql("SELECT policyname FROM pg_policies").query(String.class).list()).isEmpty();
	}

	@Test
	void a_portrait_goes_in_the_background_with_its_person() throws Exception {
		upload();

		ask(HttpMethod.DELETE, person);

		await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertThat(stored()).isEmpty());
	}

	@Test
	void a_replaced_portrait_goes_and_the_new_one_stays() throws Exception {
		upload();
		upload();

		cleanUp();

		assertThat(stored()).containsExactly(written.getLast());
	}

	@Test
	void a_portrait_nobody_was_given_because_the_program_ended_goes() {
		doThrow(new ProgramEnds()).when(worlds).givePortrait(any(), any(), any(), any());
		assertThat(catchThrowable(this::upload)).hasRootCauseInstanceOf(ProgramEnds.class);
		assertThat(stored()).hasSize(1);

		cleanUp();

		assertThat(stored()).isEmpty();
	}

	@Test
	void a_portrait_nobody_was_given_because_the_database_was_away_goes() {
		doThrow(new IllegalStateException("database")).when(worlds).givePortrait(any(), any(), any(), any());
		doThrow(new IllegalStateException("database")).when(pictures).discard(any());
		assertThat(catchThrowable(this::upload)).isNotNull();
		doCallRealMethod().when(pictures).discard(any());
		assertThat(stored()).hasSize(1);

		cleanUp();

		assertThat(stored()).isEmpty();
	}

	@Test
	void a_portrait_goes_that_was_replaced_just_before_the_program_ended() throws Exception {
		upload();
		doThrow(new ProgramEnds()).when(pictures).markReplaced(any());
		assertThat(catchThrowable(this::upload)).hasRootCauseInstanceOf(ProgramEnds.class);
		doCallRealMethod().when(pictures).markReplaced(any());
		assertThat(stored()).hasSize(2);

		cleanUp();

		assertThat(stored()).containsExactly(written.getLast());
	}

	@Test
	void a_portrait_goes_that_was_taken_down_just_before_the_program_ended() throws Exception {
		upload();
		doThrow(new ProgramEnds()).when(pictures).markReplaced(any());
		assertThat(catchThrowable(() -> ask(HttpMethod.DELETE, person + "/portrait"))).hasRootCauseInstanceOf(ProgramEnds.class);
		doCallRealMethod().when(pictures).markReplaced(any());
		assertThat(stored()).hasSize(1);

		cleanUp();

		assertThat(stored()).isEmpty();
	}

	@Test
	void a_portrait_no_player_was_given_goes_and_the_one_they_have_stays() throws Exception {
		var player = campaign + "/players/" + ask(HttpMethod.GET, campaign).get("campaign").get("party").get(0).get("id").asString();
		upload(player);
		doThrow(new ProgramEnds()).when(worlds).givePlayerPortrait(any(), any(), any(), any());
		assertThat(catchThrowable(() -> upload(player))).hasRootCauseInstanceOf(ProgramEnds.class);
		assertThat(stored()).hasSize(2);

		cleanUp();

		assertThat(stored()).containsExactly(written.getFirst());
	}

	@Test
	void a_portrait_nobody_has_is_still_shown_for_a_day_because_a_battle_may_show_it() {
		doThrow(new ProgramEnds()).when(worlds).givePortrait(any(), any(), any(), any());
		assertThat(catchThrowable(this::upload)).hasRootCauseInstanceOf(ProgramEnds.class);

		wall.replaceUnused(Instant.now().plus(Duration.ofHours(25)));
		gallery.clearReplaced(Instant.now().plus(Duration.ofHours(23)));
		assertThat(stored()).hasSize(1);

		gallery.clearReplaced(Instant.now().plus(Duration.ofHours(25)));
		assertThat(stored()).isEmpty();
	}

	@Test
	void a_cover_goes_that_arrived_after_its_book_went_and_whose_answer_was_lost() {
		var covers = new CopyOnWriteArrayList<UUID>();
		doAnswer(call -> {
			UUID file = call.getArgument(0);
			var book = database.sql("SELECT id FROM bookshelf.book WHERE file_id = :file").param("file", file).query(UUID.class).single();
			reader.delete(gm, "/books/" + book);
			call.callRealMethod();
			covers.add(file);
			throw new IllegalStateException("no answer");
		}).when(bookFiles).writeCover(any(), any());
		reader.add(gm, new BookPress().page("Kettles", "A kettle whistles " + gm).print(), "Kettles");
		await().atMost(Duration.ofSeconds(60)).until(() -> !covers.isEmpty());
		assertThat(bookFiles.cover(covers.getFirst())).isPresent();

		await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> {
			cleanUp();
			assertThat(bookFiles.cover(covers.getFirst())).isEmpty();
		});
	}

	/** Everything that runs every hour, a month from now. */
	private void cleanUp() {
		var later = Instant.now().plus(MUCH_LATER);
		gallery.clearUnusedPlaces(later);
		wall.replaceUnused(later);
		gallery.clearReplaced(later);
		gallery.clearDiscarded(later);
		arrivals.clearOld(later);
		farewell.sweep(later);
	}

	private List<UUID> stored() {
		return written.stream().filter(picture -> pictureFiles.read(picture).isPresent()).toList();
	}

	private void upload() throws Exception {
		upload(person);
	}

	private void upload(String sitter) throws Exception {
		http.perform(MockMvcRequestBuilders.put("/api" + sitter + "/portrait").with(user(gm)).with(csrf()).contentType(MediaType.IMAGE_JPEG).content(picture())).andReturn();
	}

	private JsonNode ask(HttpMethod method, String path) throws Exception {
		var response = http.perform(MockMvcRequestBuilders.request(method, "/api" + path).with(user(gm)).with(csrf())).andReturn().getResponse();
		assertThat(response.getStatus()).as(response.getContentAsString()).isBetween(200, 299);
		return json.readTree(response.getContentAsString());
	}

	private static byte[] picture() throws IOException {
		var content = new ByteArrayOutputStream();
		ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), "jpg", content);
		return content.toByteArray();
	}

	private static class ProgramEnds extends Error {
	}

	@TestConfiguration(proxyBeanMethods = false)
	static class RestrictedDatabase {

		@Bean
		PostgreSQLContainer restrictedPostgres() {
			var postgres = new PostgreSQLContainer("postgres:18");
			postgres.start();
			var owner = JdbcClient.create(new DriverManagerDataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword()));
			owner.sql("CREATE ROLE app LOGIN PASSWORD 'app' NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB").update();
			owner.sql("ALTER DATABASE " + postgres.getDatabaseName() + " OWNER TO app").update();
			return postgres;
		}

		@Bean
		DynamicPropertyRegistrar restrictedUser(PostgreSQLContainer postgres) {
			return properties -> {
				properties.add("spring.datasource.url", postgres::getJdbcUrl);
				properties.add("spring.datasource.username", () -> "app");
				properties.add("spring.datasource.password", () -> "app");
			};
		}
	}
}
