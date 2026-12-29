package ch.gdevxy.gemumasuta.assistant.adapter.in.web;

import static java.util.Map.entry;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.assistant.BerthNine;
import ch.gdevxy.gemumasuta.assistant.Games;
import ch.gdevxy.gemumasuta.assistant.Written;
import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.UsageLedger;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.Writers;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.play.Evenings;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.Track.During;
import ch.gdevxy.gemumasuta.world.Worlds;
import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@ApplicationModuleTest(module = "assistant", extraIncludes = "shared")
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@ActiveProfiles("test")
@TestPropertySource(properties = "gemumasuta.assistant.daily-calls=40")
class AssistantApiTest {

	private static final String SESSION = "\"sessionId\":\"" + BerthNine.SESSION.value() + "\"";
	private static final Map<Class<?>, Object> ANSWERS = Map.ofEntries(
			entry(Answers.Questions.class, new Answers.Questions(List.of(new Answers.Question("Who is lying?", List.of("Ada", "Bo"))))),
			entry(Answers.Sketch.class, Written.SKETCH),
			entry(Answers.Person.class, Written.PERSON),
			entry(Answers.Scene.class, Written.SCENE),
			entry(Answers.Cue.class, new Answers.Cue("The line goes dead.", List.of(), "They know", List.of())),
			entry(Answers.Line.class, new Answers.Line("Tuna", "Not this one.", "A lie")),
			entry(Answers.Gaps.class, new Answers.Gaps(List.of(new Answers.Gap("Who pays?", "", "Ines")), List.of())),
			entry(Answers.Aftermath.class, new Answers.Aftermath(List.of(new Answers.Move("p1", "She waits.")))),
			entry(Answers.Plan.class, new Answers.Plan("Two", "Last time.", "A knock.", List.of(), Written.SKETCH.session().scenes())),
			entry(Answers.Music.class, new Answers.Music(List.of(new Answers.Music.Piece("Mezzanine", "Massive Attack", "It creeps.", During.FIGHT)))));

	@Autowired MockMvc mvc;
	@Autowired UsageLedger ledger;
	@MockitoBean Writers writers;
	@MockitoBean Rulesets rulesets;
	@MockitoBean Worlds worlds;
	@MockitoBean Scripts scripts;
	@MockitoBean Evenings evenings;
	@MockitoBean Bookshelf bookshelf;

	private final Writer writer = mock();
	private GmId gm;

	@BeforeEach
	void a_story_of_this_game_master() {
		gm = new GmId(UUID.randomUUID());
		reset(writer);
		Games games = new Games();
		when(rulesets.get(any())).thenAnswer(call -> games.get(call.getArgument(0)));
		when(rulesets.offered(any())).thenAnswer(call -> games.offered(call.<GameKey>getArgument(0)));
		when(rulesets.check(any(), any())).thenAnswer(call -> games.check(call.getArgument(0), call.getArgument(1)));
		when(worlds.view(any(), any())).thenThrow(new NotFoundException("Campaign"));
		when(scripts.view(any(), any())).thenThrow(new NotFoundException("Session"));
		doReturn(BerthNine.WORLD).when(worlds).view(gm, BerthNine.CAMPAIGN);
		doReturn(BerthNine.SCRIPT).when(scripts).view(gm, BerthNine.SESSION);
		when(evenings.of(gm, BerthNine.SESSION)).thenReturn(Optional.of(BerthNine.EVENING));
		when(evenings.learned(gm, BerthNine.CAMPAIGN)).thenReturn(Set.copyOf(BerthNine.EVENING.learned()));
		when(writers.available(gm)).thenReturn(true);
		when(writers.of(any())).thenReturn(Optional.empty());
		doReturn(Optional.of(writer)).when(writers).of(gm);
		when(writer.write(any())).thenAnswer(call -> Objects.requireNonNull(ANSWERS.get(call.<Assignment<?>>getArgument(0).answer())));
	}

	@Test
	void an_outline_is_a_whole_story_whose_parts_belong_together() throws Exception {
		String story = ask("outline", "{\"game\":\"shadowrun-6e\",\"idea\":\"A fish truck\",\"answers\":[{\"question\":\"Why?\",\"answer\":\"Money\"}]}")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.people.length()").value(2))
				.andExpect(jsonPath("$.people[0].name").value("Ada"))
				.andExpect(jsonPath("$.people[0].hello").value("Are you them?"))
				.andExpect(jsonPath("$.people[0].sheet.body").value("3"))
				.andExpect(jsonPath("$.session.scenes[0].name").value("Bar"))
				.andExpect(jsonPath("$.session.scenes[0].fight").isEmpty())
				.andReturn().getResponse().getContentAsString();

		String ada = JsonPath.read(story, "$.people[0].id");
		assertThat(JsonPath.<List<String>>read(story, "$.session.scenes[0].people")).containsExactly(ada);
		assertThat(ledger.usedToday(gm)).isEqualTo(6);
	}

	@Test
	void questions_and_people_and_scenes_are_answered() throws Exception {
		ask("questions", "{\"game\":\"shadowrun-6e\",\"idea\":\"A fish truck\"}").andExpect(jsonPath("$.questions[0].suggestions[1]").value("Bo"));
		ask("person", "{\"campaignId\":\"" + BerthNine.CAMPAIGN.value() + "\",\"brief\":\"A courier\"}").andExpect(jsonPath("$.name").value("Joss"));
		ask("scene", "{" + SESSION + ",\"brief\":\"His office\"}").andExpect(jsonPath("$.people[0]").value(BerthNine.INES.toString()));
	}

	@Test
	void a_new_story_is_written_in_the_chosen_language_from_the_first_question_to_the_last_scene() throws Exception {
		ask("questions", "{\"game\":\"shadowrun-6e\",\"idea\":\"A fish truck\",\"language\":\"fr\"}").andExpect(status().isOk());
		ask("outline", "{\"game\":\"shadowrun-6e\",\"idea\":\"A fish truck\",\"answers\":[],\"language\":\"fr\"}").andExpect(status().isOk());

		assertThat(instructions()).hasSize(7).allSatisfy(instructions -> assertThat(instructions).contains("Write every text in French (Français)"));
	}

	@Test
	void whoever_names_no_language_is_answered_in_the_one_of_the_idea() throws Exception {
		ask("questions", "{\"game\":\"shadowrun-6e\",\"idea\":\"Un camion\"}").andExpect(status().isOk());
		ask("questions", "{\"game\":\"shadowrun-6e\",\"idea\":\"Un camion\",\"language\":null}").andExpect(status().isOk());

		assertThat(instructions()).hasSize(2).allSatisfy(instructions -> assertThat(instructions).contains("language of the game master's own text"));
	}

	@Test
	void an_existing_story_is_continued_in_its_own_language() throws Exception {
		doReturn(BerthNine.worldIn(Language.GERMAN)).when(worlds).view(gm, BerthNine.CAMPAIGN);
		String scene = SESSION + ",\"sceneId\":\"" + BerthNine.YARD + "\"";

		ask("person", "{\"campaignId\":\"" + BerthNine.CAMPAIGN.value() + "\",\"brief\":\"A courier\"}").andExpect(status().isOk());
		ask("scene", "{" + SESSION + "}").andExpect(status().isOk());
		ask("cue", "{" + scene + ",\"prompt\":\"They run\"}").andExpect(status().isOk());
		reply(BerthNine.INES).andExpect(status().isOk());
		ask("gaps", "{" + SESSION + "}").andExpect(status().isOk());
		ask("aftermath", "{" + SESSION + "}").andExpect(status().isOk());
		ask("next-session", "{" + SESSION + "}").andExpect(status().isOk());

		assertThat(instructions()).hasSize(10).allSatisfy(instructions -> assertThat(instructions).contains("Write every text in German (Deutsch)"));
	}

	@ParameterizedTest
	@ValueSource(strings = {"questions", "outline"})
	void an_unknown_language_is_refused_before_anything_is_spent(String task) throws Exception {
		ask(task, "{\"game\":\"shadowrun-6e\",\"idea\":\"A fish truck\",\"language\":\"tlh\"}").andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value(containsString("fr (Français)")));
		verify(writer, never()).write(any());
	}

	private List<String> instructions() {
		ArgumentCaptor<Assignment<?>> assignments = ArgumentCaptor.captor();
		verify(writer, atLeastOnce()).write(assignments.capture());
		return assignments.getAllValues().stream().<String>map(Assignment::instructions).toList();
	}

	@Test
	void the_table_gets_words_for_what_nobody_wrote() throws Exception {
		ask("cue", "{" + SESSION + ",\"sceneId\":\"" + BerthNine.YARD + "\",\"prompt\":\"They call the police\"}")
				.andExpect(jsonPath("$.prompt").value("They call the police")).andExpect(jsonPath("$.read").value("The line goes dead."));
		reply(BerthNine.INES).andExpect(jsonPath("$.say").value("Not this one."));
	}

	@Test
	void music_is_recommended_for_a_scene_or_the_whole_story_with_or_without_a_wish() throws Exception {
		ask("music", "{" + SESSION + ",\"sceneId\":\"" + BerthNine.YARD + "\",\"wish\":\"Slower\"}").andExpect(jsonPath("$.tracks[0].title").value("Mezzanine"))
				.andExpect(jsonPath("$.tracks[0].by").value("Massive Attack")).andExpect(jsonPath("$.tracks[0].during").value("FIGHT")).andExpect(jsonPath("$.tracks[0].link").doesNotExist());
		ask("music", "{" + SESSION + ",\"sceneId\":null,\"wish\":\"\"}").andExpect(status().isOk());
		ask("music", "{" + SESSION + ",\"sceneId\":\"" + UUID.randomUUID() + "\"}").andExpect(status().isNotFound());
		ask("music", "{" + SESSION + ",\"wish\":\"" + "x".repeat(1_001) + "\"}").andExpect(status().isUnprocessableContent());

		assertThat(ledger.usedToday(gm)).isEqualTo(2);
	}

	@Test
	void the_evening_is_followed_by_moves_and_another_session() throws Exception {
		ask("gaps", "{" + SESSION + "}").andExpect(jsonPath("$.gaps.length()").value(2));
		ask("aftermath", "{" + SESSION + ",\"told\":\"They won\"}").andExpect(jsonPath("$.moves[0].personId").value(BerthNine.INES.toString()));
		ask("next-session", "{" + SESSION + ",\"moves\":[\"She waits.\"]}").andExpect(jsonPath("$.recap").value("Last time."))
				.andExpect(jsonPath("$.scenes.length()").value(3)).andExpect(jsonPath("$.campaign").doesNotExist());
	}

	@Test
	void a_session_can_be_checked_before_it_was_ever_played() throws Exception {
		when(evenings.of(gm, BerthNine.SESSION)).thenReturn(Optional.empty());

		ask("gaps", "{" + SESSION + "}").andExpect(status().isOk());
	}

	@Test
	void what_players_learned_in_an_earlier_session_is_known_before_the_next_one_starts() throws Exception {
		when(evenings.of(gm, BerthNine.SESSION)).thenReturn(Optional.empty());
		int known = BerthNine.EVENING.learned().size();

		ask("cue", "{" + SESSION + ",\"sceneId\":\"" + BerthNine.YARD + "\",\"prompt\":\"They call the police\"}").andExpect(status().isOk());

		ArgumentCaptor<Assignment<?>> assignment = ArgumentCaptor.captor();
		verify(writer).write(assignment.capture());
		assertThat(known).isPositive();
		assertThat(assignment.getValue().toString().split("\\(The players know this\\.\\)", -1)).hasSize(known + 1);
	}

	@ParameterizedTest
	@ValueSource(strings = {"scene", "gaps", "aftermath", "next-session", "cue", "reply", "music", "person"})
	void what_belongs_to_another_game_master_is_not_found(String task) throws Exception {
		String anything = "{" + SESSION + ",\"campaignId\":\"" + BerthNine.CAMPAIGN.value() + "\",\"sceneId\":\"" + BerthNine.YARD + "\",\"personId\":\""
				+ BerthNine.INES + "\",\"prompt\":\"x\",\"said\":\"x\"}";

		ask(new GmId(UUID.randomUUID()), task, anything).andExpect(status().isNotFound());
		verify(writer, never()).write(any());
	}

	@Test
	void somebody_from_another_story_cannot_answer() throws Exception {
		reply(UUID.randomUUID()).andExpect(status().isNotFound());
	}

	@Test
	void an_empty_idea_is_answered_with_advice() throws Exception {
		ask("questions", "{\"game\":\"shadowrun-6e\",\"idea\":\" \"}").andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value(containsString("One sentence")));
		ask("questions", "{\"idea\":\"A truck\"}").andExpect(status().isBadRequest());
	}

	@Test
	void the_daily_limit_ends_the_help_until_tomorrow() throws Exception {
		ledger.take(gm, 38, 40);
		reply(BerthNine.INES).andExpect(status().isOk());

		reply(BerthNine.INES).andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.detail").value(containsString("tomorrow")));
		helpFor(gm).andExpect(jsonPath("$.available").value(true))
				.andExpect(jsonPath("$.leftToday").value(0));
	}

	@Test
	void only_a_refused_call_is_free() throws Exception {
		doThrow(WriterUnavailableException.refused(AiProvider.GEMINI, null)).when(writer).write(any());
		reply(BerthNine.INES).andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.detail").value("Gemini turned this down. Put it differently, or write with another key."));
		assertThat(ledger.usedToday(gm)).isZero();

		doThrow(WriterUnavailableException.tooSlow(null)).when(writer).write(any());
		reply(BerthNine.INES).andExpect(status().isServiceUnavailable());
		assertThat(ledger.usedToday(gm)).isEqualTo(1);
	}

	@Test
	void a_third_request_at_once_is_told_to_wait() throws Exception {
		CountDownLatch writing = new CountDownLatch(2);
		CountDownLatch done = new CountDownLatch(1);
		doAnswer(call -> {
			writing.countDown();
			done.await(10, TimeUnit.SECONDS);
			return ANSWERS.get(Answers.Line.class);
		}).when(writer).write(any());
		try (var threads = Executors.newVirtualThreadPerTaskExecutor()) {
			var first = threads.submit(() -> reply(BerthNine.INES).andExpect(status().isOk()));
			var second = threads.submit(() -> reply(BerthNine.INES).andExpect(status().isOk()));
			assertThat(writing.await(10, TimeUnit.SECONDS)).isTrue();

			reply(BerthNine.INES).andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.detail").value(containsString("wait")));
			done.countDown();
			first.get();
			second.get();
		}
		reply(BerthNine.INES).andExpect(status().isOk());
	}

	@Test
	void too_much_text_is_turned_away_before_anything_is_spent() throws Exception {
		String scene = SESSION + ",\"sceneId\":\"" + BerthNine.YARD + "\"";
		ask("cue", "{" + scene + ",\"prompt\":\"" + "x".repeat(1_001) + "\"}").andExpect(status().isUnprocessableContent());
		ask("next-session", "{" + SESSION + ",\"moves\":[\"" + "x".repeat(2_001) + "\"]}").andExpect(status().isUnprocessableContent());
		ask("outline", "{\"game\":\"shadowrun-6e\",\"idea\":\"A truck\",\"answers\":[{\"question\":\"Why?\",\"answer\":\"" + "x".repeat(1_001) + "\"}]}")
				.andExpect(status().isUnprocessableContent());
		verify(writer, never()).write(any());
	}

	@Test
	void without_a_key_of_their_own_nobody_can_ask() throws Exception {
		when(writers.available(gm)).thenReturn(false);
		doReturn(Optional.empty()).when(writers).of(gm);

		reply(BerthNine.INES).andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.detail").value("Add an AI key to have things written for you. Everything else works without it."));
		helpFor(gm).andExpect(jsonPath("$.available").value(false)).andExpect(jsonPath("$.leftToday").value(39));
	}

	@Test
	void one_game_masters_key_is_not_used_for_another() throws Exception {
		var other = new GmId(UUID.randomUUID());

		helpFor(other).andExpect(jsonPath("$.available").value(false));
		ask(other, "questions", "{\"game\":\"shadowrun-6e\",\"idea\":\"A fish truck\"}").andExpect(status().isServiceUnavailable());

		verify(writers, never()).of(gm);
		verify(writer, never()).write(any());
	}

	@Test
	void a_refused_key_is_named_and_does_not_count_for_the_day() throws Exception {
		doThrow(WriterUnavailableException.keyRefused(AiProvider.OPENAI, null)).when(writer).write(any());

		reply(BerthNine.INES).andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.detail").value("OpenAI no longer accepts your key. Replace it under \"AI\" in the menu."));

		assertThat(ledger.usedToday(gm)).isZero();
		verify(writer).write(any());
		verify(writer).close();
	}

	@Test
	void many_requests_at_once_cannot_pass_the_limit() {
		long granted = IntStream.range(0, 40).parallel().filter(i -> ledger.take(gm, 3, 25).isPresent()).count();

		assertThat(granted).isEqualTo(8);
		assertThat(ledger.usedToday(gm)).isEqualTo(24);
		assertThat(ledger.usedToday(new GmId(UUID.randomUUID()))).isZero();
		assertThat(ledger.take(new GmId(UUID.randomUUID()), 3, 2)).isEmpty();
	}

	private ResultActions helpFor(GmId who) throws Exception {
		return mvc.perform(get("/api/assistant").with(user(who.value().toString())));
	}

	private ResultActions reply(UUID person) throws Exception {
		return ask("reply", "{" + SESSION + ",\"sceneId\":\"" + BerthNine.BAR + "\",\"personId\":\"" + person + "\",\"said\":\"Tuna?\"}");
	}

	private ResultActions ask(String task, String body) throws Exception {
		return ask(gm, task, body);
	}

	private ResultActions ask(GmId who, String task, String body) throws Exception {
		return mvc.perform(post("/api/assistant/" + task).with(user(who.value().toString())).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
	}
}
