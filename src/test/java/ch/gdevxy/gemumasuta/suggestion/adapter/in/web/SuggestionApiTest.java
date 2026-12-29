package ch.gdevxy.gemumasuta.suggestion.adapter.in.web;

import static ch.gdevxy.gemumasuta.suggestion.Samples.LONG_NIGHT;
import static ch.gdevxy.gemumasuta.suggestion.Samples.fight;
import static ch.gdevxy.gemumasuta.suggestion.Samples.onlyPerson;
import static ch.gdevxy.gemumasuta.suggestion.Samples.personWithSecret;
import static ch.gdevxy.gemumasuta.suggestion.Samples.scene;
import static ch.gdevxy.gemumasuta.suggestion.Samples.scenes;
import static ch.gdevxy.gemumasuta.suggestion.Samples.wholeStory;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.SuggestionIntegrationTest;
import ch.gdevxy.gemumasuta.suggestion.application.Arrival;
import ch.gdevxy.gemumasuta.suggestion.domain.Field;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import ch.gdevxy.gemumasuta.suggestion.domain.Review;
import ch.gdevxy.gemumasuta.suggestion.domain.Rewording;
import ch.gdevxy.gemumasuta.suggestion.domain.Rows;
import ch.gdevxy.gemumasuta.suggestion.domain.Story;
import ch.gdevxy.gemumasuta.suggestion.domain.Subject;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.Wish;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import ch.gdevxy.gemumasuta.world.application.PeopleService;
import com.jayway.jsonpath.JsonPath;
import java.io.UnsupportedEncodingException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@SuggestionIntegrationTest
class SuggestionApiTest {

	private static final String LIST = "/api/suggestions";

	private final GmId gm = new GmId(UUID.randomUUID());
	private final GmId stranger = new GmId(UUID.randomUUID());

	@Autowired
	private MockMvcTester mvc;
	@Autowired
	private Arrival arrival;
	@Autowired
	private Worlds worlds;
	@Autowired
	private Scripts scripts;
	@Autowired
	private PeopleService people;

	private CampaignId story;
	private SessionId session;

	@BeforeEach
	void a_story_with_a_session() {
		story = worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, null, "Wet Neon", "", "", List.of(), List.of(), List.of()));
		session = scripts.create(gm, new NewSession(story, "Friday", "", "", List.of(), List.of())).id();
	}

	@Test
	void the_list_says_what_each_brings() {
		var person = arrival.person(gm, "Claude", story, personWithSecret("Mira"));
		var whole = arrival.story(gm, "OpenCode", GameKeys.SHADOWRUN, null, Language.FRENCH, wholeStory());

		var list = send(gm, HttpMethod.GET, LIST, "");

		assertThat(list).hasStatusOk();
		assertThat(this.<List<Map<String, Object>>>read(list, "$")).satisfiesExactly(
				first -> assertThat(first).containsOnlyKeys("id", "kind", "from", "at", "game", "language", "title", "campaignId", "story", "people", "secrets", "scenes", "changes", "about")
						.containsEntry("id", whole.id().value().toString()).containsEntry("kind", "STORY").containsEntry("from", "OpenCode")
						.containsEntry("title", "Cold Harbour").containsEntry("game", "shadowrun-6e")
						.containsEntry("language", "fr").containsEntry("campaignId", null).containsEntry("story", null)
						.containsEntry("people", 2).containsEntry("secrets", 1).containsEntry("scenes", 2),
				second -> assertThat(second)
						.containsEntry("id", person.id().value().toString()).containsEntry("kind", "PERSON").containsEntry("title", "Mira Voss")
						.containsEntry("at", person.at().toString()).containsEntry("language", null)
						.containsEntry("campaignId", story.value().toString()).containsEntry("story", "Wet Neon")
						.containsEntry("people", 1).containsEntry("secrets", 1).containsEntry("scenes", 0));
	}

	@Test
	void reading_answers_every_part() {
		var suggested = arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory());
		var mira = suggested.contents().people().getFirst().id().toString();

		var answer = send(gm, HttpMethod.GET, path(suggested), "");

		assertThat(answer).hasStatusOk();
		assertThat(this.<Map<String, Object>>read(answer, "$"))
				.containsOnlyKeys("id", "kind", "from", "at", "game", "language", "version", "campaignId", "sessionId", "incomplete", "story", "people",
						"secrets", "session", "scenes", "changed", "seen")
				.containsEntry("language", null).containsEntry("version", 1).containsEntry("incomplete", false).containsEntry("sessionId", null)
				.containsEntry("story", Map.of("title", "Cold Harbour", "premise", "A ship nobody ordered", "tone", "Wet and quiet"))
				.containsEntry("session", Map.of("title", "The Long Night", "recap", "", "opening", "It rains.", "timeline", List.of()));
		assertThat(this.<Map<String, Object>>read(answer, "$.people[0]"))
				.containsOnlyKeys("id", "name", "role", "group", "wants", "fears", "look", "voice", "hello", "ask", "push", "never", "sheet",
						"skills", "attacks", "gear")
				.doesNotContainValue(null).containsEntry("id", mira).containsEntry("sheet", Map.of("body", "4"));
		assertThat(this.<String>read(answer, "$.secrets[0].text")).isEqualTo("The ship is empty.");
		assertThat(this.<Map<String, Object>>read(answer, "$.scenes[0]"))
				.containsOnlyKeys("name", "place", "mood", "atmosphere", "readAloud", "lookCloser", "notes", "people", "secrets", "moments", "fight")
				.containsEntry("people", List.of(mira)).containsEntry("fight", null).containsEntry("notes", List.of());
		assertThat(this.<Map<String, Object>>read(answer, "$.scenes[1].fight"))
				.containsOnlyKeys("name", "begin", "plan", "twist", "endings", "map", "foes", "playerSpots").doesNotContainValue(null);
		assertThat(this.<Map<String, Object>>read(answer, "$.scenes[1].fight.map"))
				.containsOnlyKeys("width", "height", "ground", "pieces", "rooms", "pictureId");
	}

	@Test
	void changes_are_read_beside_the_story_and_kept_by_choosing() {
		var suggested = arrival.changes(gm, "Claude", story, new Review(List.of(
				new Wish(Subject.STORY, story.value().toString(), Story.of(worlds.view(gm, story)).readAs(story.value()), Map.of(Field.TONE, Rows.of("Loud"), Field.PREMISE, Rows.of("A ship")), "Clearer."),
				new Wish(Subject.SESSION, session.value().toString(), Story.of(scripts.view(gm, session)).readAs(session.value()), Map.of(Field.OPENING, Rows.of("It rains.")), null)), List.of()));

		var answer = send(gm, HttpMethod.GET, path(suggested), "");

		assertThat(this.<List<String>>read(answer, "$.changed[*].name")).containsExactly("Wet Neon", "Friday");
		assertThat(this.<Map<String, Object>>read(answer, "$.changed[0]")).containsOnlyKeys("subject", "id", "name", "sessionId", "changes")
				.containsEntry("subject", "STORY").containsEntry("id", story.value().toString()).containsEntry("sessionId", null);
		assertThat(this.<Map<String, Object>>read(answer, "$.changed[0].changes[1]")).containsOnlyKeys("id", "field", "row", "state", "now", "after", "reason")
				.containsEntry("field", "TONE").containsEntry("row", null).containsEntry("state", "FITS")
				.containsEntry("now", List.of(List.of(""))).containsEntry("after", List.of(List.of("Loud"))).containsEntry("reason", "Clearer.");
		String chosen = read(answer, "$.changed[0].changes[1].id");
		int seen = this.<Integer>read(answer, "$.seen");
		var body = "{\"changes\": [\"%s\"], \"seen\": %d}".formatted(chosen, seen);
		var outdated = "{\"changes\": [\"%s\"], \"seen\": %d}".formatted(chosen, seen + 1);
		assertThat(send(gm, HttpMethod.POST, path(suggested) + "/keep-changes", "{\"changes\": []}")).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(send(gm, HttpMethod.POST, path(suggested) + "/keep-changes", outdated)).hasStatus(HttpStatus.CONFLICT);
		assertThat(send(stranger, HttpMethod.POST, path(suggested) + "/keep-changes", body)).hasStatus(HttpStatus.NOT_FOUND);

		var kept = send(gm, HttpMethod.POST, path(suggested) + "/keep-changes", body);

		assertThat(this.<String>read(kept, "$.campaignId")).isEqualTo(story.value().toString());
		assertThat(worlds.view(gm, story).campaign().tone()).isEqualTo("Loud");
		assertThat(worlds.view(gm, story).campaign().premise()).isEmpty();
	}

	@Test
	void a_paragraph_is_counted_where_it_is_now() {
		var pier = scripts.addScene(gm, session, reading(List.of("It rains.", "The ship is dark.")));
		var suggested = arrival.changes(gm, "Claude", story, new Review(List.of(), List.of(new Rewording(pier.id().toString(), "is dark", "burns", null))));
		assertThat(this.<Map<String, Object>>read(send(gm, HttpMethod.GET, path(suggested), ""), "$.changed[0].changes[0].row")).isEqualTo(Map.of("at", 1, "of", 2));

		scripts.rewriteScene(gm, session, pier.id(), reading(List.of("Before.", "It rains.", "The ship is dark.")), pier.version());
		assertThat(this.<Map<String, Object>>read(send(gm, HttpMethod.GET, path(suggested), ""), "$.changed[0].changes[0].row")).isEqualTo(Map.of("at", 2, "of", 3));

		scripts.rewriteScene(gm, session, pier.id(), reading(List.of("It rains.")), pier.version() + 1);
		assertThat(this.<Object>read(send(gm, HttpMethod.GET, path(suggested), ""), "$.changed[0].changes[0].row")).isNull();
	}

	@Test
	void an_incomplete_one_says_so() {
		var jonas = UUID.fromString(read(keep(arrival.person(gm, "Claude", story, onlyPerson("Jonas"))), "$.personId"));
		var suggested = arrival.scene(gm, "Claude", session, scenes(fight("The hold", jonas.toString())));

		people.remove(gm, story, jonas);

		var answer = send(gm, HttpMethod.GET, path(suggested), "");
		assertThat(this.<Boolean>read(answer, "$.incomplete")).isTrue();
		assertThat(this.<String>read(answer, "$.sessionId")).isEqualTo(session.value().toString());
	}

	@Test
	void keeping_answers_where_it_went() {
		var story = keep(arrival.story(gm, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory()));
		assertThat(story).hasStatusOk();
		assertThat(this.<Map<String, Object>>read(story, "$")).containsOnlyKeys("campaignId", "sessionId", "personId", "sceneId")
				.containsEntry("personId", null).containsEntry("sceneId", null);
		var campaign = new CampaignId(UUID.fromString(read(story, "$.campaignId")));
		assertThat(worlds.view(gm, campaign).people()).hasSize(2);
		assertThat(scripts.view(gm, new SessionId(UUID.fromString(read(story, "$.sessionId")))).scenes()).hasSize(2);

		var scene = keep(arrival.scene(gm, "Claude", session, scenes(scene("The pier", List.of(), List.of()))));
		assertThat(this.<String>read(scene, "$.sessionId")).isEqualTo(session.value().toString());
		assertThat(this.<String>read(scene, "$.sceneId")).isEqualTo(scripts.view(gm, session).scenes().getFirst().id().toString());
	}

	@Test
	void keeping_an_old_version_is_a_conflict() {
		var read = arrival.session(gm, "Claude", story, new Parcel(null, null, null, LONG_NIGHT, null));
		var body = body(send(gm, HttpMethod.GET, path(read), ""));
		arrival.add(gm, read.id(), scenes(scene("The pier", List.of(), List.of())));

		assertThat(send(gm, HttpMethod.POST, path(read) + "/keep", body)).hasStatus(HttpStatus.CONFLICT);
		assertThat(send(gm, HttpMethod.POST, path(read) + "/keep", body.replace("\"version\"", "\"was\""))).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(scripts.cards(gm, story)).hasSize(1);
	}

	@Test
	void something_missing_is_refused_instead_of_failing() {
		var suggested = arrival.person(gm, "Claude", story, onlyPerson("Mira"));

		for (var people : List.of("[null]", "[]", "[{\"group\": false, \"name\": \"Mira\"}]", "null")) {
			assertThat(send(gm, HttpMethod.POST, path(suggested) + "/keep", "{\"version\": 1, \"people\": %s}".formatted(people)))
					.as(people).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		}
	}

	@Test
	void discarding_removes_it() {
		var suggested = arrival.person(gm, "Claude", story, onlyPerson("Mira"));

		assertThat(send(gm, HttpMethod.DELETE, path(suggested), "")).hasStatus(HttpStatus.NO_CONTENT);

		assertThat(send(gm, HttpMethod.DELETE, path(suggested), "")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(send(gm, HttpMethod.GET, path(suggested), "")).hasStatus(HttpStatus.NOT_FOUND);
	}

	@Test
	void somebody_elses_is_not_found() {
		var suggested = arrival.person(gm, "Claude", story, onlyPerson("Mira"));
		var body = body(send(gm, HttpMethod.GET, path(suggested), ""));

		assertThat(this.<List<Object>>read(send(stranger, HttpMethod.GET, LIST, ""), "$")).isEmpty();
		assertThat(send(stranger, HttpMethod.GET, path(suggested), "")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(send(stranger, HttpMethod.POST, path(suggested) + "/keep", body)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(send(stranger, HttpMethod.DELETE, path(suggested), "")).hasStatus(HttpStatus.NOT_FOUND);

		assertThat(send(gm, HttpMethod.GET, path(suggested), "")).hasStatusOk();
	}

	private static NewScene reading(List<String> readAloud) {
		return new NewScene("The pier", "", Mood.STREET, null, readAloud, List.of(), List.of(), List.of(), List.of(), List.of(), null);
	}

	private MvcTestResult keep(Suggestion suggestion) {
		return send(gm, HttpMethod.POST, path(suggestion) + "/keep", body(send(gm, HttpMethod.GET, path(suggestion), "")));
	}

	private static String path(Suggestion suggestion) {
		return LIST + "/" + suggestion.id().value();
	}

	private MvcTestResult send(GmId who, HttpMethod method, String path, String body) {
		return mvc.method(method).uri(path).with(user(who.value().toString())).with(csrf())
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
