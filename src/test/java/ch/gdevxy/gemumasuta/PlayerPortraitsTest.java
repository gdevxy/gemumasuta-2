package ch.gdevxy.gemumasuta;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.illustration.application.UploadedPictures;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** A player's picture on its whole way: from the page of people through the story into a running fight, and out of the storage again. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@ActiveProfiles("test")
class PlayerPortraitsTest {

	private static final Duration SOON = Duration.ofSeconds(30);

	@Autowired
	private MockMvc http;
	@Autowired
	private JsonMapper json;
	@Autowired
	private JdbcClient database;
	@Autowired
	private Gallery gallery;
	@Autowired
	private PictureFiles files;
	@MockitoSpyBean
	private PictureEditor editor;

	private String gm;
	private String campaign;
	private String session;

	@BeforeEach
	void a_story_with_players() throws Exception {
		gm = UUID.randomUUID().toString();
		var copy = ask(HttpMethod.POST, "/samples/berth-nine", Map.of());
		campaign = "/campaigns/" + copy.get("campaignId").asString();
		session = copy.get("sessionId").asString();
	}

	@Test
	void an_uploaded_picture_becomes_the_portrait_of_the_player() throws Exception {
		var before = story();

		var saved = read(upload(portraitOf(0), picture()));

		assertThat(portrait(saved, 0)).isNotNull();
		assertThat(portrait(saved, 1)).isNull();
		assertThat(saved.get("version")).isEqualTo(before.get("version"));
		assertThat(story()).isEqualTo(saved);
		assertThat(http.perform(MockMvcRequestBuilders.get("/api/pictures/" + portrait(saved, 0))).andReturn().getResponse().getContentType()).isEqualTo("image/jpeg");
		assertThat(ask(HttpMethod.PUT, campaign, before).get("party")).isEqualTo(saved.get("party"));
	}

	@Test
	void a_replaced_portrait_stays_for_a_day_and_a_removed_one_goes_at_once() throws Exception {
		var first = portrait(read(upload(portraitOf(0), picture())), 0);
		var second = portrait(read(upload(portraitOf(0), picture())), 0);
		assertThat(files.read(first)).isPresent();
		gallery.clearReplaced(Instant.now().plus(Duration.ofHours(25)));
		assertThat(files.read(first)).isEmpty();
		assertThat(files.read(second)).isPresent();

		assertThat(portrait(ask(HttpMethod.DELETE, portraitOf(0), null), 0)).isNull();

		assertThat(files.read(second)).isEmpty();
	}

	@Test
	void the_picture_goes_with_the_player_and_nobody_elses_does() throws Exception {
		var gone = portrait(read(upload(portraitOf(0), picture())), 0);
		var kept = portrait(read(upload(portraitOf(1), picture())), 1);

		leaveOutTheFirst();

		await().atMost(SOON).untilAsserted(() -> assertThat(files.read(gone)).isEmpty());
		assertThat(files.read(kept)).isPresent();
		assertThat(portrait(story(), 0)).isEqualTo(kept);
	}

	@Test
	void the_pictures_go_with_the_story() throws Exception {
		var picture = portrait(read(upload(portraitOf(0), picture())), 0);

		perform(gm, HttpMethod.DELETE, campaign, null);

		await().atMost(SOON).untilAsserted(() -> assertThat(files.read(picture)).isEmpty());
	}

	@Test
	void a_player_removed_while_the_picture_arrives_leaves_none_behind() throws Exception {
		doAnswer(call -> {
			leaveOutTheFirst();
			return call.callRealMethod();
		}).when(editor).redraw(any());

		assertThat(upload(portraitOf(0), picture()).getStatus()).isEqualTo(404);

		assertThat(picturesOf(gm)).isZero();
	}

	@Test
	void another_game_master_finds_no_player_and_an_unknown_player_gets_no_picture() throws Exception {
		var portrait = portrait(read(upload(portraitOf(0), picture())), 0);
		var address = portraitOf(0);
		var owner = gm;

		gm = UUID.randomUUID().toString();
		assertThat(upload(address, picture()).getStatus()).isEqualTo(404);
		assertThat(perform(gm, HttpMethod.DELETE, address, null).getStatus()).isEqualTo(404);
		gm = owner;
		assertThat(upload(campaign + "/players/" + UUID.randomUUID() + "/portrait", picture()).getStatus()).isEqualTo(404);
		assertThat(perform(gm, HttpMethod.DELETE, campaign + "/players/" + UUID.randomUUID() + "/portrait", null).getStatus()).isEqualTo(404);

		assertThat(portrait(story(), 0)).isEqualTo(portrait);
		assertThat(files.read(portrait)).isPresent();
	}

	@Test
	void what_is_too_large_or_no_picture_is_refused_with_a_reason() throws Exception {
		assertThat(upload(portraitOf(0), new byte[UploadedPictures.LARGEST + 1]).getContentAsString()).contains("at most 8 MB");
		assertThat(upload(portraitOf(0), new byte[] {1, 2, 3}).getContentAsString()).contains("cannot be opened");
	}

	@Test
	void pictures_of_players_count_among_the_pictures_of_people_and_in_the_room_of_the_account() throws Exception {
		fill(499, 0);
		assertThat(upload(portraitOf(0), picture()).getStatus()).isEqualTo(200);
		assertThat(upload(portraitOf(1), picture()).getContentAsString()).contains("already has 500 pictures of people");
		verify(editor).redraw(any());

		database.sql("DELETE FROM illustration.picture WHERE owner_id = :gm").param("gm", UUID.fromString(gm)).update();
		fill(1, 2048L * 1024 * 1024);
		assertThat(upload(portraitOf(1), picture()).getContentAsString()).contains("not enough room");
		assertThat(portrait(story(), 1)).isNull();
	}

	@Test
	void nobody_brings_a_picture_without_signing_in() throws Exception {
		var answer = http.perform(MockMvcRequestBuilders.put("/api" + portraitOf(0)).with(csrf()).contentType(MediaType.IMAGE_JPEG).content(picture())).andReturn();

		assertThat(answer.getResponse().getStatus()).isEqualTo(401);
		verify(editor, never()).redraw(any());
	}

	@Test
	void a_running_fight_shows_the_newest_portrait_on_both_screens_and_keeps_it_when_a_step_is_taken_back() throws Exception {
		var first = portrait(read(upload(portraitOf(0), picture())), 0);
		var battle = fight();
		var table = "/table/" + battle.get("tableCode").asString();
		var player = StreamSupport.stream(battle.get("combatants").spliterator(), false).filter(one -> one.get("personId").isNull()).findFirst().orElseThrow();
		var address = "/battles/" + battle.get("id").asString();
		assertThat(facesIn(battle.get("combatants"))).containsExactly(first);
		ask(HttpMethod.POST, address + "/out", Map.of("combatantId", player.get("id").asString(), "out", true));
		var deed = ask(HttpMethod.GET, address, null).get("undo").asString();

		var second = portrait(read(upload(portraitOf(0), picture())), 0);
		await().atMost(SOON).untilAsserted(() -> assertThat(facesIn(ask(HttpMethod.GET, table, null).get("tokens"))).containsExactly(second));

		var undone = ask(HttpMethod.POST, address + "/undo", Map.of("what", deed));
		assertThat(facesIn(undone.get("combatants"))).containsExactly(second);
		assertThat(undone.get("undo").isNull()).isTrue();

		ask(HttpMethod.DELETE, portraitOf(0), null);
		await().atMost(SOON).untilAsserted(() -> assertThat(facesIn(ask(HttpMethod.GET, table, null).get("tokens"))).isEmpty());
	}

	private JsonNode fight() throws Exception {
		var evening = "/evenings/" + ask(HttpMethod.POST, "/sessions/" + session + "/evening", Map.of()).get("id").asString();
		var scenes = ask(HttpMethod.GET, "/sessions/" + session, null).get("scenes");
		var scene = StreamSupport.stream(scenes.spliterator(), false).filter(one -> !one.get("fight").isNull()).findFirst().orElseThrow();
		return ask(HttpMethod.POST, evening + "/battle", Map.of("sceneId", scene.get("id").asString()));
	}

	private static List<UUID> facesIn(JsonNode everybody) {
		return StreamSupport.stream(everybody.spliterator(), false).map(one -> one.get("portraitId")).filter(portrait -> !portrait.isNull())
				.map(portrait -> UUID.fromString(portrait.asString())).toList();
	}

	private void leaveOutTheFirst() throws Exception {
		var story = (ObjectNode) story();
		var party = StreamSupport.stream(story.get("party").spliterator(), false).skip(1).toList();
		ask(HttpMethod.PUT, campaign, story.set("party", json.valueToTree(party)));
	}

	private void fill(int count, long size) {
		for (int number = 0; number < count; number++) {
			database.sql("INSERT INTO illustration.picture (id, campaign_id, person_id, owner_id, media_type, size) VALUES (:id, :campaign, :id, :gm, 'image/jpeg', :size)")
					.param("id", UUID.randomUUID()).param("campaign", UUID.fromString(campaign.substring("/campaigns/".length()))).param("gm", UUID.fromString(gm))
					.param("size", size).update();
		}
	}

	private int picturesOf(String who) {
		return database.sql("SELECT count(*) FROM illustration.picture WHERE owner_id = :gm").param("gm", UUID.fromString(who)).query(Integer.class).single();
	}

	private JsonNode story() throws Exception {
		return ask(HttpMethod.GET, campaign, null).get("campaign");
	}

	private String portraitOf(int player) throws Exception {
		return campaign + "/players/" + story().get("party").get(player).get("id").asString() + "/portrait";
	}

	private static UUID portrait(JsonNode story, int player) {
		var portrait = story.get("party").get(player).get("portraitId");
		return portrait.isNull() ? null : UUID.fromString(portrait.asString());
	}

	private static byte[] picture() throws IOException {
		var content = new ByteArrayOutputStream();
		ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), "jpg", content);
		return content.toByteArray();
	}

	private MockHttpServletResponse upload(String address, byte[] picture) throws Exception {
		return http.perform(MockMvcRequestBuilders.put("/api" + address).with(user(gm)).with(csrf()).contentType(MediaType.IMAGE_JPEG).content(picture))
				.andReturn().getResponse();
	}

	private JsonNode ask(HttpMethod method, String path, Object body) throws Exception {
		return read(perform(gm, method, path, body));
	}

	private JsonNode read(MockHttpServletResponse answer) throws Exception {
		assertThat(answer.getStatus()).as(answer.getContentAsString()).isEqualTo(200);
		return json.readTree(answer.getContentAsString());
	}

	private MockHttpServletResponse perform(String who, HttpMethod method, String path, Object body) throws Exception {
		var request = MockMvcRequestBuilders.request(method, "/api" + path).with(user(who)).with(csrf());
		if (body != null) {
			request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		}
		return http.perform(request).andReturn().getResponse();
	}
}
