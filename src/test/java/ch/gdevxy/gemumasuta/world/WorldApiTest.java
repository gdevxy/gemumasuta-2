package ch.gdevxy.gemumasuta.world;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import ch.gdevxy.gemumasuta.bookshelf.OpenBooks;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import com.jayway.jsonpath.JsonPath;
import java.io.UnsupportedEncodingException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WorldIntegrationTest
class WorldApiTest {

	private static final String CAMPAIGN = """
			{"game": "paranoia-perfect", "title": "%s", "premise": "Fix the vending machine", "tone": "Cheerful",
			 "players": ["Ana"], "version": %d}""";
	private static final String PERSON = """
			{"name": "%s", "role": "Hygiene officer", "group": false, "wants": "", "fears": "", "look": "", "voice": "",
			 "hello": "Citizen!", "ask": [{"topic": "Soap", "say": "Soap is above your clearance.", "how": "Brightly"}],
			 "push": [], "never": "", "sheet": {"clearance": "%s", "moxie": " "}, "attacks": [], "gear": ""%s}""";

	@Autowired
	private MockMvcTester mvc;
	@Autowired
	private RemovalWitness witness;

	private String gm;
	private String stranger;
	@Autowired
	private OpenBooks books;

	private String campaign;
	private String person;
	private String secret;
	private String fact;

	@BeforeEach
	void write_a_small_world() {
		gm = UUID.randomUUID().toString();
		stranger = UUID.randomUUID().toString();
		secret = UUID.randomUUID().toString();
		person = UUID.randomUUID().toString();
		var world = """
				{"game": "paranoia-perfect", "title": "Soap", "premise": "", "tone": "", "players": [],
				 "people": [%s], "secrets": [{"id": "%s", "text": "The soap is alive."}]}"""
				.formatted(person("Bob-R-SKY-2", "Red", ", \"id\": \"" + person + "\""), secret);
		campaign = "/api/campaigns/" + read(send(gm, HttpMethod.POST, "/api/campaigns", world), "$.campaign.id");
		fact = read(send(gm, HttpMethod.POST, campaign + "/facts", "{\"text\": \"It rained.\", \"origin\": \"FOLLOWS\"}"), "$.id");
	}

	@Test
	void a_world_answers_everything_that_is_true_in_it() {
		assertThat(get(gm, campaign)).hasStatusOk().bodyJson()
				.hasPathSatisfying("$.campaign.game", game -> game.assertThat().isEqualTo("paranoia-perfect"))
				.hasPathSatisfying("$.people[0].id", id -> id.assertThat().isEqualTo(person))
				.hasPathSatisfying("$.people[0].portraitId", portrait -> portrait.assertThat().isNull())
				.hasPathSatisfying("$.people[0].sheet", sheet -> sheet.assertThat().asMap().containsOnlyKeys("clearance"))
				.hasPathSatisfying("$.secrets[0].id", id -> id.assertThat().isEqualTo(secret))
				.hasPathSatisfying("$.facts[0].origin", origin -> origin.assertThat().isEqualTo("FOLLOWS"));
	}

	@Test
	void campaigns_are_listed_newest_first_and_only_your_own() {
		send(gm, HttpMethod.POST, "/api/campaigns", CAMPAIGN.formatted("Newer", 0));

		var cards = get(gm, "/api/campaigns");

		assertThat(this.<List<String>>read(cards, "$[*].title")).containsExactly("Newer", "Soap");
		assertThat(this.<List<Integer>>read(cards, "$[*].people")).containsExactly(0, 1);
		assertThat(this.<List<String>>read(get(stranger, "/api/campaigns"), "$[*].title")).isEmpty();
	}

	@Test
	void saving_over_a_change_that_was_not_read_is_a_conflict() {
		assertThat(send(gm, HttpMethod.PUT, campaign, CAMPAIGN.formatted("Better soap", 0))).hasStatusOk().bodyJson()
				.hasPathSatisfying("$.version", version -> version.assertThat().isEqualTo(1))
				.hasPathSatisfying("$.title", title -> title.assertThat().isEqualTo("Better soap"));

		assertThat(send(gm, HttpMethod.PUT, campaign, CAMPAIGN.formatted("Worse soap", 0))).hasStatus(HttpStatus.CONFLICT);
	}

	@Test
	void whoever_sends_only_names_gets_the_same_players_back() {
		var before = send(gm, HttpMethod.PUT, campaign, CAMPAIGN.formatted("Soap", 0));
		String ana = read(before, "$.party[0].id");

		var after = send(gm, HttpMethod.PUT, campaign, CAMPAIGN.formatted("Soap", 1).replace("[\"Ana\"]", "[\"Bo\", \"Ana\"]"));

		assertThat(this.<List<String>>read(after, "$.players")).containsExactly("Bo", "Ana");
		assertThat(this.<List<String>>read(after, "$.party[*].name")).containsExactly("Bo", "Ana");
		assertThat(this.<String>read(after, "$.party[1].id")).isEqualTo(ana);
	}

	@Test
	void the_party_decides_who_plays_and_nobody_is_given_a_portrait_that_way() {
		var id = UUID.randomUUID();
		var saved = send(gm, HttpMethod.PUT, campaign, withParty(0, "{\"id\": \"%s\", \"name\": \"Bo\", \"portraitId\": \"%s\"}, {\"id\": \"%s\", \"name\": \"\"}"
				.formatted(id, UUID.randomUUID(), UUID.randomUUID())));

		assertThat(this.<List<String>>read(saved, "$.players")).containsExactly("Bo");
		assertThat(this.<List<String>>read(saved, "$.party[*].name")).containsExactly("Bo", "");
		assertThat(this.<String>read(saved, "$.party[0].id")).isEqualTo(id.toString());
		assertThat(this.<Object>read(saved, "$.party[0].portraitId")).isNull();
		assertThat(send(gm, HttpMethod.PUT, campaign, withParty(1, "null"))).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
	}

	@Test
	void whoever_says_nothing_about_players_changes_nobody() {
		send(gm, HttpMethod.PUT, campaign, CAMPAIGN.formatted("Soap", 0));

		var saved = send(gm, HttpMethod.PUT, campaign, "{\"game\": \"paranoia-perfect\", \"title\": \"Foam\", \"party\": null, \"version\": 1}");

		assertThat(this.<List<String>>read(saved, "$.players")).containsExactly("Ana");
	}

	@Test
	void a_player_who_is_no_longer_listed_is_announced_as_removed() {
		var ana = UUID.randomUUID();
		var bo = UUID.randomUUID();
		send(gm, HttpMethod.PUT, campaign, withParty(0, "{\"id\": \"%s\", \"name\": \"Ana\"}, {\"id\": \"%s\", \"name\": \"Bo\"}".formatted(ana, bo)));

		send(gm, HttpMethod.PUT, campaign, withParty(1, "{\"id\": \"%s\", \"name\": \"Bob\"}".formatted(bo)));

		assertThat(witness.heardOf(new PlayerRemoved(campaignId(), ana))).isTrue();
		assertThat(witness.heardOf(new PlayerRemoved(campaignId(), bo))).isFalse();
	}

	private static String withParty(int version, String players) {
		return "{\"game\": \"paranoia-perfect\", \"title\": \"Soap\", \"players\": [\"Ignored\"], \"party\": [%s], \"version\": %d}".formatted(players, version);
	}

	@Test
	void keeping_a_fact_does_not_disturb_the_campaign_being_edited() {
		send(gm, HttpMethod.POST, campaign + "/facts", "{\"text\": \"It snowed.\", \"origin\": \"INVENTED\"}");

		assertThat(send(gm, HttpMethod.PUT, campaign, CAMPAIGN.formatted("Better soap", 0))).hasStatusOk();
	}

	@Test
	void a_story_is_pinned_and_let_go_again() {
		assertThat(this.<List<Boolean>>read(get(gm, "/api/campaigns"), "$[*].pinned")).containsExactly(false);

		assertThat(pin(gm, true)).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(pin(gm, true)).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(this.<List<Boolean>>read(get(gm, "/api/campaigns"), "$[*].pinned")).containsExactly(true);

		assertThat(pin(gm, false)).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(this.<List<Boolean>>read(get(gm, "/api/campaigns"), "$[*].pinned")).containsExactly(false);
	}

	@Test
	void pinning_a_story_does_not_disturb_whoever_is_editing_it() {
		pin(gm, true);

		assertThat(send(gm, HttpMethod.PUT, campaign, CAMPAIGN.formatted("Better soap", 0))).hasStatusOk();
		assertThat(this.<List<Boolean>>read(get(gm, "/api/campaigns"), "$[*].pinned")).containsExactly(true);
	}

	@Test
	void nobody_pins_the_story_of_another_gm() {
		assertThat(pin(stranger, true)).hasStatus(HttpStatus.NOT_FOUND);

		assertThat(this.<List<Boolean>>read(get(gm, "/api/campaigns"), "$[*].pinned")).containsExactly(false);
	}

	private MvcTestResult pin(String who, boolean pinned) {
		return send(who, HttpMethod.PUT, campaign + "/pin", "{\"pinned\": %s}".formatted(pinned));
	}

	@Test
	void people_can_be_met_changed_and_forgotten() {
		var met = send(gm, HttpMethod.POST, campaign + "/people", person("Ann-O-SKY-1", "Orange", ""));
		assertThat(met).hasStatusOk();
		var ann = campaign + "/people/" + read(met, "$.id");

		assertThat(send(gm, HttpMethod.PUT, ann, person("Ann-Y-SKY-1", "Yellow", ", \"version\": 0"))).hasStatusOk().bodyJson()
				.hasPathSatisfying("$.sheet.clearance", clearance -> clearance.assertThat().isEqualTo("Yellow"))
				.hasPathSatisfying("$.version", version -> version.assertThat().isEqualTo(1));
		assertThat(send(gm, HttpMethod.PUT, ann, person("Ann", "Yellow", ", \"version\": 0"))).hasStatus(HttpStatus.CONFLICT);
		assertThat(send(gm, HttpMethod.PUT, ann, person("Ann", "Yellow", ""))).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(send(gm, HttpMethod.DELETE, ann, "")).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(send(gm, HttpMethod.DELETE, ann, "")).hasStatus(HttpStatus.NOT_FOUND);
	}

	@Test
	void somebody_from_a_book_keeps_the_page_until_the_book_is_gone() {
		var kettles = books.add(new GmId(UUID.fromString(gm)), new GameKey("paranoia-perfect"), Language.ENGLISH, "Kettles", List.of(OpenBooks.text("Bot", "It beeps.")));
		var met = send(gm, HttpMethod.POST, campaign + "/people", person("Bot", "Red", source(kettles, 1)));
		var bot = campaign + "/people/" + read(met, "$.id");

		assertThat(this.<Map<String, Object>>read(met, "$.source")).isEqualTo(Map.of("bookId", kettles.toString(), "book", "Kettles", "page", 1, "printed", "p1"));
		assertThat(this.<String>read(send(gm, HttpMethod.PUT, bot, person("Bot 2", "Red", ", \"version\": 0")), "$.source.book")).isEqualTo("Kettles");
		assertThat(this.<String>read(send(gm, HttpMethod.PUT, bot, person("Bot 3", "Red", source(UUID.randomUUID(), 1) + ", \"version\": 1")), "$.source.book")).isEqualTo("Kettles");
		assertThat(this.<List<String>>read(get(gm, campaign), "$.people[*].source.book")).containsExactly("Kettles");

		books.remove(kettles);
		assertThat(this.<Object>read(get(gm, campaign), "$.people[1].source")).isNull();
	}

	@Test
	void a_page_of_somebody_elses_book_is_no_source() {
		var kettles = books.add(new GmId(UUID.fromString(stranger)), new GameKey("paranoia-perfect"), Language.ENGLISH, "Kettles", List.of(OpenBooks.text("Bot", "It beeps.")));

		assertThat(this.<Object>read(send(gm, HttpMethod.POST, campaign + "/people", person("Bot", "Red", source(kettles, 1))), "$.source")).isNull();
	}

	private static String source(UUID book, int page) {
		return ", \"source\": {\"bookId\": \"%s\", \"book\": \"x\", \"page\": %d, \"printed\": null}".formatted(book, page);
	}

	@Test
	void a_broken_rule_is_explained_to_the_gm() {
		assertThat(send(gm, HttpMethod.POST, campaign + "/people", person("Ann", "Pink", "")))
				.hasStatus(HttpStatus.UNPROCESSABLE_CONTENT).bodyJson()
				.hasPathSatisfying("$.detail", detail -> detail.assertThat().asString().startsWith("Security clearance must be one of"));
		assertThat(send(gm, HttpMethod.POST, "/api/campaigns", CAMPAIGN.formatted(" ", 0)))
				.hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
	}

	@ParameterizedTest
	@ValueSource(strings = {"\"players\": [null]", "\"people\": [null]", "\"secrets\": [null]", "\"secrets\": [{}]",
			"\"people\": [{\"group\": false}]",
			"\"people\": [{\"id\": \"7b1f8f5e-0c55-4d57-8f0e-0a4f3c6f1d11\", \"group\": false, \"name\": \"Bob\", \"ask\": [null]}]",
			"\"people\": [{\"id\": \"7b1f8f5e-0c55-4d57-8f0e-0a4f3c6f1d11\", \"group\": false, \"name\": \"Bob\", \"push\": [null]}]",
			"\"people\": [{\"id\": \"7b1f8f5e-0c55-4d57-8f0e-0a4f3c6f1d11\", \"group\": false, \"name\": \"Bob\", \"attacks\": [null]}]",
			"\"people\": [{\"id\": \"7b1f8f5e-0c55-4d57-8f0e-0a4f3c6f1d11\", \"group\": false, \"name\": \"Bob\", \"skills\": [null]}]"})
	void a_new_campaign_with_something_missing_in_a_list_is_refused(String list) {
		var world = "{\"game\": \"paranoia-perfect\", \"title\": \"Soap\", %s}".formatted(list);

		assertThat(send(gm, HttpMethod.POST, "/api/campaigns", world)).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
	}

	@Test
	void a_gm_has_room_for_two_hundred_campaigns() {
		for (int campaigns = 1; campaigns < 200; campaigns++) {
			assertThat(send(gm, HttpMethod.POST, "/api/campaigns", CAMPAIGN.formatted("Soap", 0))).hasStatusOk();
		}

		assertThat(send(gm, HttpMethod.POST, "/api/campaigns", CAMPAIGN.formatted("One more", 0)))
				.hasStatus(HttpStatus.UNPROCESSABLE_CONTENT).bodyJson()
				.hasPathSatisfying("$.detail", detail -> detail.assertThat()
						.isEqualTo("You already have 200 campaigns, which is the most. Remove one you no longer need first"));
		assertThat(send(stranger, HttpMethod.POST, "/api/campaigns", CAMPAIGN.formatted("First", 0))).hasStatusOk();
	}

	@Test
	void text_with_characters_the_database_cannot_hold_is_still_kept() {
		assertThat(send(gm, HttpMethod.POST, campaign + "/secrets", "{\"text\": \"Bob\\u0000 lies.\"}")).hasStatusOk()
				.bodyJson().hasPathSatisfying("$.text", text -> text.assertThat().isEqualTo("Bob lies."));
	}

	@Test
	void secrets_can_be_added_rewritten_and_removed() {
		var added = campaign + "/secrets/"
				+ read(send(gm, HttpMethod.POST, campaign + "/secrets", "{\"text\": \"Bob is a clone.\"}"), "$.id");

		assertThat(send(gm, HttpMethod.PUT, added, "{\"text\": \"Bob is two clones.\"}")).hasStatusOk();
		assertThat(this.<List<String>>read(get(gm, campaign), "$.secrets[*].text"))
				.containsExactly("The soap is alive.", "Bob is two clones.");
		assertThat(send(gm, HttpMethod.DELETE, added, "")).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(this.<List<String>>read(get(gm, campaign), "$.secrets[*].id")).containsExactly(secret);
	}

	@Test
	void a_fact_can_be_forgotten() {
		assertThat(send(gm, HttpMethod.DELETE, campaign + "/facts/" + fact, "")).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(this.<List<String>>read(get(gm, campaign), "$.facts[*].id")).isEmpty();
	}

	@Test
	void removing_a_campaign_removes_all_of_it_and_tells_the_others() {
		assertThat(send(gm, HttpMethod.DELETE, campaign, "")).hasStatus(HttpStatus.NO_CONTENT);

		assertThat(get(gm, campaign)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(witness.heardOf(campaignId())).isTrue();
	}

	@Test
	void removing_a_person_tells_the_others() {
		var removed = new PersonRemoved(campaignId(), UUID.fromString(person));

		assertThat(send(stranger, HttpMethod.DELETE, campaign + "/people/" + person, "")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(witness.heardOf(removed)).isFalse();

		assertThat(send(gm, HttpMethod.DELETE, campaign + "/people/" + person, "")).hasStatus(HttpStatus.NO_CONTENT);
		assertThat(witness.heardOf(removed)).isTrue();
	}

	@Test
	void another_gm_can_neither_see_nor_touch_anything() {
		var before = body(get(gm, campaign));

		assertThat(get(stranger, campaign)).hasStatus(HttpStatus.NOT_FOUND);
		assertRefused(HttpMethod.PUT, "", CAMPAIGN.formatted("Mine", 0));
		assertRefused(HttpMethod.DELETE, "", "");
		assertRefused(HttpMethod.POST, "/people", person("Spy", "Red", ""));
		assertRefused(HttpMethod.PUT, "/people/" + person, person("Spy", "Red", ", \"version\": 0"));
		assertRefused(HttpMethod.DELETE, "/people/" + person, "");
		assertRefused(HttpMethod.POST, "/secrets", "{\"text\": \"Mine\"}");
		assertRefused(HttpMethod.PUT, "/secrets/" + secret, "{\"text\": \"Mine\"}");
		assertRefused(HttpMethod.DELETE, "/secrets/" + secret, "");
		assertRefused(HttpMethod.POST, "/facts", "{\"text\": \"Mine\", \"origin\": \"WRITTEN\"}");
		assertRefused(HttpMethod.DELETE, "/facts/" + fact, "");

		assertThat(body(get(gm, campaign))).isEqualTo(before);
		assertThat(witness.heardOf(campaignId())).isFalse();
	}

	@Test
	void a_story_keeps_its_language_until_another_is_chosen() {
		assertThat(this.<Object>read(get(gm, campaign), "$.campaign.language")).isNull();
		var made = send(gm, HttpMethod.POST, "/api/campaigns", CAMPAIGN.formatted("Savon", 0).replace("{", "{\"language\": \"fr\", "));
		assertThat(this.<String>read(made, "$.campaign.language")).isEqualTo("fr");
		var path = "/api/campaigns/" + read(made, "$.campaign.id");

		assertThat(this.<String>read(send(gm, HttpMethod.PUT, path, CAMPAIGN.formatted("Mousse", 0)), "$.language")).isEqualTo("fr");
		assertThat(this.<List<String>>read(get(gm, "/api/campaigns"), "$[*].language")).containsExactly("fr", null);
		send(gm, HttpMethod.PUT, path, CAMPAIGN.formatted("Schaum", 1).replace("{", "{\"language\": \"de\", "));
		assertThat(this.<String>read(get(gm, path), "$.campaign.language")).isEqualTo("de");
	}

	@Test
	void a_story_keeps_its_music_until_it_is_changed() {
		var rain = CAMPAIGN.formatted("Soap", 0).replace("{", "{\"music\": [{\"id\": \"%s\", \"title\": \"Rain\", \"during\": \"FIGHT\"}], ".formatted(UUID.randomUUID()));
		assertThat(this.<List<Object>>read(get(gm, campaign), "$.campaign.music")).isEmpty();

		assertThat(this.<String>read(send(gm, HttpMethod.PUT, campaign, rain), "$.music[0].during")).isEqualTo("FIGHT");
		send(gm, HttpMethod.PUT, campaign, CAMPAIGN.formatted("Soap", 1));

		assertThat(this.<String>read(get(gm, campaign), "$.campaign.music[0].title")).isEqualTo("Rain");
		assertThat(send(gm, HttpMethod.PUT, campaign, CAMPAIGN.formatted("Soap", 2).replace("{", "{\"music\": [{\"title\": \"Rain\", \"link\": \"javascript:alert(1)\"}], ")))
				.hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
	}

	@Test
	void an_unknown_language_is_refused_with_the_choices() {
		var klingon = CAMPAIGN.formatted("Soap", 0).replace("{", "{\"language\": \"tlh\", ");

		for (var refused : List.of(send(gm, HttpMethod.POST, "/api/campaigns", klingon), send(gm, HttpMethod.PUT, campaign, klingon))) {
			assertThat(refused).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT).bodyJson()
					.hasPathSatisfying("$.detail", detail -> detail.assertThat().asString().contains("tlh", "fr (Français)"));
		}
	}

	private void assertRefused(HttpMethod method, String path, String body) {
		assertThat(send(stranger, method, campaign + path, body)).as(method + " " + path).hasStatus(HttpStatus.NOT_FOUND);
	}

	private CampaignId campaignId() {
		return new CampaignId(UUID.fromString(campaign.substring(campaign.lastIndexOf('/') + 1)));
	}

	private static String person(String name, String clearance, String more) {
		return PERSON.formatted(name, clearance, more);
	}

	private MvcTestResult get(String who, String path) {
		return mvc.get().uri(path).with(user(who)).exchange();
	}

	private MvcTestResult send(String who, HttpMethod method, String path, String body) {
		return mvc.method(method).uri(path).with(user(who)).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(body).exchange();
	}

	private <T> T read(MvcTestResult result, String path) {
		return JsonPath.read(body(result), path);
	}

	private static String body(MvcTestResult result) {
		try {
			return result.getResponse().getContentAsString();
		} catch (UnsupportedEncodingException e) {
			throw new IllegalStateException(e);
		}
	}
}
