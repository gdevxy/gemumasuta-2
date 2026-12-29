package ch.gdevxy.gemumasuta;

import static ch.gdevxy.gemumasuta.suggestion.Samples.LONG_NIGHT;
import static ch.gdevxy.gemumasuta.suggestion.Samples.person;
import static ch.gdevxy.gemumasuta.suggestion.Samples.wholeStory;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.awaitility.Awaitility.await;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.domain.Sessions;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.suggestion.application.Arrival;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.world.CampaignId;
import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.support.TransactionTemplate;

/** One game master cannot fill the database, whichever way sessions come in. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@ActiveProfiles("test")
class RoomForWordsTest {

	private static final int EACH_STORY = 100;
	private static final int EACH_ACCOUNT = 500;
	private static final String STORY_IS_FULL = "This story already has 100 sessions, which is the most. Remove one you no longer need first.";
	private static final String ACCOUNT_IS_FULL = "Your stories already have 500 sessions together, which is the most. Remove one you no longer need first.";

	@Autowired
	private MockMvc http;
	@Autowired
	private JdbcClient jdbc;
	@Autowired
	private Arrival suggestions;
	@Autowired
	private Keeping keeping;
	@Autowired
	private Sessions sessions;
	@Autowired
	private TransactionTemplate transaction;

	private GmId gm;
	private CampaignId story;

	@BeforeEach
	void a_story_with_one_session() throws Exception {
		gm = new GmId(UUID.randomUUID());
		String opened = sample().andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		story = new CampaignId(UUID.fromString(JsonPath.read(opened, "$.campaignId")));
	}

	/** Other tests look at whole tables of the same database. */
	@AfterEach
	void nothing_stays() {
		for (var table : List.of("suggestion.waiting", "script.session", "world.campaign")) {
			jdbc.sql("DELETE FROM " + table).update();
		}
	}

	@Test
	void a_story_takes_a_hundred_sessions_and_no_more() throws Exception {
		written(story, EACH_STORY - 2);
		write().andExpect(status().isOk());

		assertRefused(write(), STORY_IS_FULL);

		assertThat(count("script.session", "owner_id")).isEqualTo(EACH_STORY);
	}

	@Test
	void all_stories_together_take_five_hundred() throws Exception {
		elsewhere(EACH_ACCOUNT - 2);
		write().andExpect(status().isOk());

		assertRefused(write(), ACCOUNT_IS_FULL);
	}

	@Test
	void sessions_of_others_do_not_count() throws Exception {
		written(new GmId(UUID.randomUUID()), CampaignId.random(), EACH_ACCOUNT);

		write().andExpect(status().isOk());
	}

	@Test
	void a_sample_that_does_not_fit_leaves_no_empty_story() throws Exception {
		elsewhere(EACH_ACCOUNT - 1);

		assertRefused(sample(), ACCOUNT_IS_FULL);

		assertThat(count("world.campaign", "gm_id")).isOne();
	}

	@Test
	void a_suggested_session_that_does_not_fit_stays_a_suggestion() throws Exception {
		var suggestion = suggestions.session(gm, "Claude", story, new Parcel(null, List.of(person("Mira")), List.of(), LONG_NIGHT, List.of()));
		int people = count("world.person", "gm_id");
		written(story, EACH_STORY - 1);

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> keep(suggestion)).withMessage(STORY_IS_FULL);

		assertThat(count("world.person", "gm_id")).isEqualTo(people);
		assertThat(count("suggestion.waiting", "owner_id")).isOne();
	}

	@Test
	void a_suggested_story_that_does_not_fit_stays_a_suggestion() throws Exception {
		var suggestion = suggestions.story(gm, "Claude", GameKeys.SHADOWRUN, null, null, wholeStory());
		elsewhere(EACH_ACCOUNT - 1);

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> keep(suggestion)).withMessage(ACCOUNT_IS_FULL);

		assertThat(count("world.campaign", "gm_id")).isOne();
	}

	@Test
	void sessions_written_at_the_same_moment_in_two_stories_do_not_get_past_the_limit_together() throws Exception {
		try (var browser = Executors.newVirtualThreadPerTaskExecutor()) {
			Future<ResultActions> second = transaction.execute(_ -> {
				sessions.reserve(gm);
				var arriving = browser.submit(this::write);
				await().atMost(30, TimeUnit.SECONDS).until(() -> jdbc.sql("SELECT count(*) FROM pg_locks WHERE NOT granted").query(Integer.class).single() > 0);
				elsewhere(EACH_ACCOUNT - 1);
				return arriving;
			});

			assertRefused(second.get(30, TimeUnit.SECONDS), ACCOUNT_IS_FULL);
		}
	}

	private void elsewhere(int count) {
		written(CampaignId.random(), count);
	}

	private void written(CampaignId campaign, int count) {
		written(gm, campaign, count);
	}

	private void written(GmId owner, CampaignId campaign, int count) {
		jdbc.sql("""
				INSERT INTO script.session (id, owner_id, campaign_id, number, content, version)
				SELECT gen_random_uuid(), :gm, :campaign, number + 1, '{}', 1 FROM generate_series(1, :count) AS number""")
				.param("gm", owner.value()).param("campaign", campaign.value()).param("count", count).update();
	}

	private int count(String table, String owner) {
		return jdbc.sql("SELECT count(*) FROM %s WHERE %s = :gm".formatted(table, owner)).param("gm", gm.value()).query(Integer.class).single();
	}

	private static void assertRefused(ResultActions result, String why) throws Exception {
		result.andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.detail").value(why));
	}

	private ResultActions write() throws Exception {
		return send("/campaigns/" + story.value() + "/sessions", """
				{"title": "Friday", "recap": "", "opening": "", "timeline": [], "scenes": []}""");
	}

	private ResultActions sample() throws Exception {
		return send("/samples/berth-nine", "{}");
	}

	private void keep(Suggestion suggestion) {
		keeping.keep(gm, suggestion.id(), suggestion.contents(), suggestion.version());
	}

	private ResultActions send(String path, String body) throws Exception {
		return http.perform(post("/api" + path).with(user(gm.value().toString())).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
	}
}
