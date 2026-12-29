package ch.gdevxy.gemumasuta;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import ch.gdevxy.gemumasuta.bookshelf.OpenBooks;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import ch.gdevxy.gemumasuta.ruleset.domain.Game.Availability;
import ch.gdevxy.gemumasuta.ruleset.domain.Games;
import ch.gdevxy.gemumasuta.samples.domain.Stories;
import ch.gdevxy.gemumasuta.samples.domain.Story;
import ch.gdevxy.gemumasuta.samples.domain.StoryCopy;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.application.Arrival;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import ch.gdevxy.gemumasuta.suggestion.domain.Review;
import ch.gdevxy.gemumasuta.suggestion.domain.Rewording;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.CampaignDetails;
import ch.gdevxy.gemumasuta.world.domain.Campaigns;
import ch.gdevxy.gemumasuta.world.domain.Party;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** On a server where Paranoia is retired and Draw Steel is hidden. */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestDatabase.class, OpenBooks.class, RetiredGameTest.OtherTimes.class})
@ActiveProfiles("test")
class RetiredGameTest {

	private static final GameKey RETIRED = new GameKey("paranoia-perfect");
	private static final String REFUSED = "Nothing new can begin with Paranoia, Perfect Edition any more.";

	private final GmId gm = new GmId(UUID.randomUUID());

	@Autowired
	private MockMvc http;
	@Autowired
	private JsonMapper json;
	@Autowired
	private OpenBooks books;
	@Autowired
	private Stories stories;
	@Autowired
	private Campaigns campaigns;
	@Autowired
	private Worlds worlds;
	@Autowired
	private Scripts scripts;
	@Autowired
	private Arrival arrival;
	@Autowired
	private TransactionTemplate transaction;

	@Test
	void a_retired_game_is_listed_but_not_offered_and_a_hidden_one_is_not_mentioned() throws Exception {
		var games = call(HttpMethod.GET, "/games", null, 200);

		assertThat(games.findValuesAsString("offered")).containsExactly("true", "false", "true");
		assertThat(games.get(1).get("key").asString()).isEqualTo("paranoia-perfect");
		assertThat(games.toString()).doesNotContain("Draw Steel", "draw-steel");
		assertThat(call(HttpMethod.GET, "/samples", null, 200).findValuesAsString("game")).containsExactly("shadowrun-6e", "fifth-edition");
	}

	@ParameterizedTest
	@CsvSource({"paranoia-perfect, missing-minute, 422", "draw-steel, nine-saints, 404"})
	void nothing_new_begins(String game, String sample, int status) throws Exception {
		var idea = Map.of("game", game, "idea", "A kettle that whistles at night", "answers", List.of());
		var book = Map.of("game", game, "title", "Kettles", "kind", "RULES", "size", 1000, "sha256", "a".repeat(64), "mine", true);

		assertRefused(call(HttpMethod.POST, "/campaigns", Map.of("game", game, "title", "Kettles"), status), status);
		assertRefused(call(HttpMethod.POST, "/samples/" + sample, null, status), status);
		assertRefused(call(HttpMethod.POST, "/assistant/questions", idea, status), status);
		assertRefused(call(HttpMethod.POST, "/assistant/outline", idea, status), status);
		assertRefused(call(HttpMethod.POST, "/books/uploads", book, status), status);
		assertThat(call(HttpMethod.GET, "/campaigns", null, 200)).isEmpty();
	}

	@Test
	void an_assistant_suggests_no_new_story_but_may_correct_one_from_before() {
		var head = new StoryHead("Kettles", "They whistle", "Warm");

		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> arrival.story(gm, "Claude", RETIRED, null, null, new Parcel(head, null, null, null, null))).withMessageStartingWith(REFUSED);
		var story = fromBefore().campaignId();
		var corrected = new Rewording(story.value().toString(), sample().campaign().title(), "Kettles", null);
		assertThat(arrival.changes(gm, "Claude", story, new Review(List.of(), List.of(corrected))).campaign()).isEqualTo(story);
	}

	private static void assertRefused(JsonNode problem, int status) {
		if (status == 422) {
			assertThat(problem.get("detail").asString()).startsWith(REFUSED);
		}
	}

	@Test
	void a_story_from_before_can_be_changed_and_played() throws Exception {
		var session = fromBefore();
		var story = "/campaigns/" + session.campaignId().value();
		var campaign = call(HttpMethod.GET, story, null, 200).get("campaign");
		var renamed = json.createObjectNode().put("game", "paranoia-perfect").put("title", "Still here").put("version", campaign.get("version").asLong());

		assertThat(call(HttpMethod.PUT, story, renamed, 200).toString()).contains("Still here");

		var evening = "/evenings/" + call(HttpMethod.POST, "/sessions/" + session.id().value() + "/evening", Map.of(), 200).get("id").asString();
		var scene = session.scenes().stream().filter(one -> one.fight() != null).findFirst().orElseThrow();
		var battle = call(HttpMethod.POST, evening + "/battle", Map.of("sceneId", scene.id()), 200);
		assertThat(battle.get("combatants")).isNotEmpty();
		call(HttpMethod.POST, "/battles/" + battle.get("id").asString() + "/end", Map.of("ending", "Everybody had tea"), 200);
	}

	@Test
	void a_book_from_before_can_be_searched_and_renamed_but_no_other_book_moves_there() throws Exception {
		var kettles = books.add(gm, RETIRED, Language.ENGLISH, "Kettles", List.of(OpenBooks.text("Whistling", "Roll 2d6.")));
		var pans = books.add(gm, new GameKey("shadowrun-6e"), Language.ENGLISH, "Pans", List.of(OpenBooks.text("Frying", "Roll 3d6.")));

		assertThat(call(HttpMethod.GET, "/books/search?game=paranoia-perfect&q=whistling", null, 200).get("passages")).hasSize(1);
		assertThat(call(HttpMethod.PUT, "/books/" + kettles, bookOf("paranoia-perfect"), 200).get("title").asString()).isEqualTo("Renamed");
		assertRefused(call(HttpMethod.PUT, "/books/" + pans, bookOf("paranoia-perfect"), 422), 422);
		call(HttpMethod.PUT, "/books/" + kettles, bookOf("fifth-edition"), 200);
	}

	private static Map<String, String> bookOf(String game) {
		return Map.of("game", game, "title", "Renamed", "kind", "RULES");
	}

	private SessionView fromBefore() {
		var copy = new StoryCopy(sample());
		var world = copy.world();
		return transaction.execute(_ -> {
			var campaign = Campaign.begin(gm, RETIRED, CampaignDetails.written(world.title(), world.premise(), world.tone(), Party.called(world.players()), null));
			campaigns.add(campaign);
			world.people().forEach(person -> worlds.add(gm, campaign.id(), person));
			world.secrets().forEach(secret -> worlds.add(gm, campaign.id(), secret));
			return scripts.create(gm, copy.session(campaign.id()));
		});
	}

	private Story sample() {
		return stories.all().stream().filter(story -> story.game().equals(RETIRED)).findFirst().orElseThrow();
	}

	private JsonNode call(HttpMethod method, String path, Object body, int expected) throws Exception {
		var request = MockMvcRequestBuilders.request(method, "/api" + path).with(user(gm.value().toString())).with(csrf());
		if (body != null) {
			request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
		}
		var response = http.perform(request).andReturn().getResponse();
		assertThat(response.getStatus()).as(path + " " + response.getContentAsString()).isEqualTo(expected);
		return json.readTree(response.getContentAsString());
	}

	@TestConfiguration
	static class OtherTimes {

		@Bean
		@Primary
		Games gamesOfOtherTimes() {
			var games = RealGames.all().stream().map(game -> switch (game.system().key().value()) {
				case "paranoia-perfect" -> with(game, Availability.RETIRED);
				case "draw-steel" -> with(game, Availability.HIDDEN);
				default -> game;
			}).toList();
			return () -> games;
		}

		private static Game with(Game game, Availability availability) {
			return new Game(game.system(), game.creatureSigns(), game.fight(), availability, game.position());
		}
	}
}
