package ch.gdevxy.gemumasuta;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Hidden games as well, since they have to be ready before anybody hears of them. */
@SpringBootTest(properties = "gemumasuta.games.show-hidden=true")
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@ActiveProfiles("test")
class WholeEveningTest {

	private static final List<String> TABLES_OF_A_STORY = List.of("world.campaign", "world.person", "world.secret", "world.fact",
			"script.session", "script.scene", "play.evening", "play.battle");

	private final String gm = UUID.randomUUID().toString();

	@Autowired
	private MockMvc http;
	@Autowired
	private JsonMapper json;
	@Autowired
	private JdbcClient database;

	@ParameterizedTest
	@ValueSource(strings = {"berth-nine", "missing-minute", "nine-saints", "the-night-mill", "visitors-book"})
	void a_sample_can_be_played_from_start_to_end_and_removed_without_a_trace(String sample) throws Exception {
		var story = post("/samples/" + sample, Map.of());
		var campaign = "/campaigns/" + story.get("campaignId").asString();
		var session = get("/sessions/" + story.get("sessionId").asString());
		var evening = "/evenings/" + post("/sessions/" + session.get("id").asString() + "/evening", Map.of()).get("id").asString();

		for (var scene : session.get("scenes")) {
			post(evening + "/scene", Map.of("sceneId", scene.get("id").asString()));
			post(evening + "/learned", Map.of("secretId", scene.get("secrets").get(0).asString(), "learned", true));
		}
		var fightScene = StreamSupport.stream(session.get("scenes").spliterator(), false).filter(scene -> !scene.get("fight").isNull()).findFirst().orElseThrow();
		var battle = post(evening + "/battle", Map.of("sceneId", fightScene.get("id").asString()));
		var foe = StreamSupport.stream(battle.get("combatants").spliterator(), false).filter(one -> !one.get("personId").isNull()).findFirst().orElseThrow();
		var commands = "/battles/" + battle.get("id").asString();
		post(commands + "/hide", Map.of("combatantId", foe.get("id").asString(), "hidden", true));

		assertThat(get("/table/" + battle.get("tableCode").asString()).toString()).doesNotContain(foe.get("id").asString());

		var afterwards = post(commands + "/end", Map.of("ending", fightScene.get("fight").get("endings").get(0).get("when").asString()));
		assertThat(afterwards.get("visited")).hasSameSizeAs(session.get("scenes"));
		assertThat(afterwards.get("log").toString()).contains("How the fight ended");

		call(HttpMethod.DELETE, campaign, null, 204);
		await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> assertThat(TABLES_OF_A_STORY).allSatisfy(table ->
				assertThat(database.sql("SELECT count(*) FROM " + table).query(Integer.class).single()).as(table).isZero()));
	}

	private JsonNode get(String path) throws Exception {
		return json.readTree(call(HttpMethod.GET, path, null, 200));
	}

	private JsonNode post(String path, Object body) throws Exception {
		return json.readTree(call(HttpMethod.POST, path, body, null));
	}

	private String call(HttpMethod method, String path, Object body, Integer expected) throws Exception {
		var request = MockMvcRequestBuilders.request(method, "/api" + path).with(user(gm)).with(csrf());
		if (body != null) {
			request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		}
		var response = http.perform(request).andReturn().getResponse();
		if (expected == null) {
			assertThat(response.getStatus()).as(path + " " + response.getContentAsString()).isBetween(200, 299);
		} else {
			assertThat(response.getStatus()).as(path + " " + response.getContentAsString()).isEqualTo(expected);
		}
		return response.getContentAsString();
	}
}
