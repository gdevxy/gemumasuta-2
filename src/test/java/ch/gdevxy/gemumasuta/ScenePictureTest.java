package ch.gdevxy.gemumasuta;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** A picture is kept by one context and used by another, and lives as long as somebody uses it. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@ActiveProfiles("test")
class ScenePictureTest {

	@Autowired
	private MockMvc http;
	@Autowired
	private JsonMapper json;
	@Autowired
	private SignIn signIn;
	@Autowired
	private Gallery gallery;

	private final Map<String, GmId> begun = new LinkedHashMap<>();
	private GmId gm;
	private JsonNode story;

	@BeforeEach
	void a_story() throws Exception {
		gm = account();
		story = begin(gm);
	}

	@AfterEach
	void leaves_nothing_behind() throws Exception {
		for (var one : begun.entrySet()) {
			assertThat(call(one.getValue(), HttpMethod.DELETE, "/campaigns/" + one.getKey(), null).getStatus()).isEqualTo(204);
		}
	}

	@Test
	void the_picture_of_a_scene_stays_until_the_scene_no_longer_shows_it() throws Exception {
		var picture = bring(gm, story);
		show(picture);

		clearTwoDaysLater();
		assertThat(statusOf(picture)).isEqualTo(200);
		assertThat(scene().get("pictureId").asString()).isEqualTo(picture);

		show(null);
		clearTwoDaysLater();
		assertThat(statusOf(picture)).isEqualTo(404);
	}

	@Test
	void a_picture_goes_with_its_scene() throws Exception {
		var picture = bring(gm, story);
		show(picture);

		assertThat(call(gm, HttpMethod.DELETE, scenePath(), null).getStatus()).isEqualTo(204);
		clearTwoDaysLater();

		assertThat(statusOf(picture)).isEqualTo(404);
	}

	@Test
	void a_picture_of_another_story_or_game_master_is_not_shown() throws Exception {
		var stranger = account();

		assertThat(show(bring(gm, begin(gm))).get("pictureId").isNull()).isTrue();
		assertThat(show(bring(stranger, begin(stranger))).get("pictureId").isNull()).isTrue();
	}

	@Test
	void a_picture_that_was_cleaned_up_does_not_come_back() throws Exception {
		var picture = bring(gm, story);
		clearTwoDaysLater();

		assertThat(show(picture).get("pictureId").isNull()).isTrue();
	}

	@Test
	void a_painter_hears_about_the_place_and_never_what_the_game_master_keeps_to_themselves() throws Exception {
		var scene = scene();

		var text = read(call(gm, HttpMethod.GET, scenePath() + "/picture/description", null)).get("text").asString();

		assertThat(text).contains(scene.get("name").asString(), "16:9").doesNotContainIgnoringCase("shadowrun");
		assertThat(scene.get("notes")).isNotEmpty().allSatisfy(note -> assertThat(text).doesNotContain(note.get("text").asString()));
	}

	private void clearTwoDaysLater() {
		gallery.clearUnusedPlaces(Instant.now().plus(Duration.ofDays(2)));
	}

	private JsonNode show(String picture) throws Exception {
		var scene = (ObjectNode) scene();
		return read(call(gm, HttpMethod.PUT, scenePath(), scene.put("pictureId", picture)));
	}

	private JsonNode scene() throws Exception {
		return read(call(gm, HttpMethod.GET, "/sessions/" + story.get("sessionId").asString(), null)).get("scenes").get(0);
	}

	private String scenePath() throws Exception {
		return "/sessions/" + story.get("sessionId").asString() + "/scenes/" + scene().get("id").asString();
	}

	private JsonNode begin(GmId who) throws Exception {
		var begins = read(call(who, HttpMethod.POST, "/samples/berth-nine", null));
		begun.put(begins.get("campaignId").asString(), who);
		return begins;
	}

	private String bring(GmId who, JsonNode into) throws Exception {
		var request = MockMvcRequestBuilders.post("/api/campaigns/" + into.get("campaignId").asString() + "/pictures")
				.contentType(MediaType.IMAGE_PNG).content(picture()).with(user(who.value().toString())).with(csrf());
		return read(http.perform(request).andReturn().getResponse()).get("id").asString();
	}

	private int statusOf(String picture) throws Exception {
		return http.perform(MockMvcRequestBuilders.get("/api/pictures/" + picture)).andReturn().getResponse().getStatus();
	}

	private GmId account() {
		return signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile("Nova", null)).id();
	}

	private JsonNode read(MockHttpServletResponse answer) throws Exception {
		assertThat(answer.getStatus()).as(answer.getContentAsString()).isEqualTo(200);
		return json.readTree(answer.getContentAsString());
	}

	private MockHttpServletResponse call(GmId who, HttpMethod method, String path, Object body) throws Exception {
		var request = MockMvcRequestBuilders.request(method, "/api" + path).with(user(who.value().toString())).with(csrf());
		if (body != null) {
			request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		}
		return http.perform(request).andReturn().getResponse();
	}

	private static byte[] picture() throws IOException {
		var content = new ByteArrayOutputStream();
		ImageIO.write(new BufferedImage(16, 9, BufferedImage.TYPE_INT_RGB), "png", content);
		return content.toByteArray();
	}
}
