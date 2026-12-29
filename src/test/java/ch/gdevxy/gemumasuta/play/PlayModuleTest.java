package ch.gdevxy.gemumasuta.play;

import static ch.gdevxy.gemumasuta.play.domain.Stage.BOOTH;
import static ch.gdevxy.gemumasuta.play.domain.Stage.DOCK;
import static ch.gdevxy.gemumasuta.play.domain.Stage.EMPTY_VAN;
import static ch.gdevxy.gemumasuta.play.domain.Stage.MAGE;
import static ch.gdevxy.gemumasuta.play.domain.Stage.TRAITOR;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.awaitility.Awaitility.await;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.illustration.MapPictures;
import ch.gdevxy.gemumasuta.illustration.MapPictures.Area;
import ch.gdevxy.gemumasuta.illustration.PictureUsers;
import ch.gdevxy.gemumasuta.play.application.BattleService;
import ch.gdevxy.gemumasuta.play.application.EveningService;
import ch.gdevxy.gemumasuta.play.domain.LastPlayed;
import ch.gdevxy.gemumasuta.play.domain.Stage;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionRemoved;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.Worlds;
import com.jayway.jsonpath.JsonPath;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.function.IntFunction;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.Timeout;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.Scenario;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;

@ApplicationModuleTest(extraIncludes = "shared", webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@Import({TestDatabase.class, OpenTable.class})
@ActiveProfiles("test")
@TestPropertySource(properties = "gemumasuta.play.table-heartbeat=100ms")
@TestInstance(TestInstance.Lifecycle.PER_METHOD)
@Timeout(60)
class PlayModuleTest {

	private static final String FINDS = "{\"sceneId\": \"%s\", \"cue\": {\"read\": \"It opens.\", \"finds\": [%s]}}";

	@MockitoBean
	Worlds worlds;
	@MockitoBean
	Scripts scripts;
	@MockitoBean
	Rulesets rulesets;
	@MockitoBean
	MapPictures pictures;
	@MockitoBean
	Bookshelf bookshelf;
	@Autowired
	PictureUsers users;
	@Autowired
	MockMvc mvc;
	@Autowired
	EveningService evenings;
	@Autowired
	BattleService battles;
	@Autowired
	TransactionTemplate transaction;
	@Autowired
	JdbcClient jdbc;
	@LocalServerPort
	int port;

	private final GmId gm = new GmId(UUID.randomUUID());
	private final GmId stranger = new GmId(UUID.randomUUID());
	private final CampaignId campaign = CampaignId.random();
	private final SessionId session = SessionId.random();

	@BeforeEach
	void a_written_session() {
		doThrow(new NotFoundException("Session")).when(scripts).view(any(), any());
		doReturn(Stage.session(session, campaign)).when(scripts).view(gm, session);
		doReturn(Stage.world(campaign, "Ana", "Bo")).when(worlds).view(gm, campaign);
		doReturn(Stage.game(TurnOrder.INITIATIVE)).when(rulesets).get(GameKeys.SHADOWRUN);
		doReturn(Stage.PROFILE).when(rulesets).combatProfile(any(), any());
	}

	@Test
	void an_evening_starts_once_and_can_be_played_again_from_the_top() throws Exception {
		send(gm, get("/api/sessions/{id}/evening", session.value())).andExpect(status().isNotFound());
		var first = start();
		assertThat(start()).isEqualTo(first);

		send(gm, post("/api/evenings/{id}/scene", first), "{\"sceneId\": \"%s\"}".formatted(BOOTH)).andExpect(status().isOk());
		send(gm, delete("/api/sessions/{id}/evening", session.value())).andExpect(status().isNoContent());
		send(gm, delete("/api/sessions/{id}/evening", session.value())).andExpect(status().isNoContent());

		assertThat(evenings.of(gm, session)).isEmpty();
		assertThat(start()).isNotEqualTo(first);
	}

	@Test
	void an_evening_only_starts_when_its_session_can_be_held() {
		doThrow(new NotFoundException("Session")).when(scripts).hold(gm, session);

		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> evenings.start(gm, session));

		assertThat(evenings.of(gm, session)).isEmpty();
	}

	@Test
	void an_evening_is_remembered() throws Exception {
		var id = start();
		send(gm, post("/api/evenings/{id}/scene", id), "{\"sceneId\": \"%s\"}".formatted(BOOTH)).andExpect(status().isOk());
		send(gm, post("/api/evenings/{id}/reading", id), "{\"sceneId\": \"%s\", \"upTo\": 2}".formatted(BOOTH)).andExpect(status().isOk());
		send(gm, post("/api/evenings/{id}/hour", id), "{\"hour\": 1}").andExpect(status().isOk());
		send(gm, post("/api/evenings/{id}/learned", id), "{\"secretId\": \"%s\", \"learned\": true}".formatted(EMPTY_VAN)).andExpect(status().isOk());
		send(gm, post("/api/evenings/{id}/log", id), "{\"text\": \"Ana lost her gun\"}").andExpect(status().isOk());

		send(gm, get("/api/sessions/{id}/evening", session.value()))
				.andExpect(jsonPath("$.id").value(id.toString()))
				.andExpect(jsonPath("$.sessionId").value(session.value().toString()))
				.andExpect(jsonPath("$.currentSceneId").value(BOOTH.toString()))
				.andExpect(jsonPath("$.visited", contains(BOOTH.toString())))
				.andExpect(jsonPath("$.hour").value(1))
				.andExpect(jsonPath("$.readUpTo['" + BOOTH + "']").value(2))
				.andExpect(jsonPath("$.learned", contains(EMPTY_VAN.toString())))
				.andExpect(jsonPath("$.log", contains("They came to The booth.", "They learned: The van is empty.", "Ana lost her gun")))
				.andExpect(jsonPath("$.battleId").isEmpty());

		send(gm, post("/api/evenings/{id}/learned", id), "{\"secretId\": \"%s\", \"learned\": false}".formatted(EMPTY_VAN))
				.andExpect(jsonPath("$.learned", hasSize(0)))
				.andExpect(jsonPath("$.log", contains("They came to The booth.", "Ana lost her gun")));
	}

	@Test
	void a_kept_improvisation_becomes_true_in_the_campaign() throws Exception {
		var id = start();
		var cue = improvise(id, "The locker holds a notebook");
		send(gm, post("/api/evenings/{id}/cues/{cue}/keep", id, cue)).andExpect(status().isOk());

		send(gm, post("/api/evenings/{id}/cues/{cue}/keep", id, cue))
				.andExpect(jsonPath("$.cues[0].kept").value(true))
				.andExpect(jsonPath("$.cues[0].lines[0].say").value("Hey!"))
				.andExpect(jsonPath("$.log", contains("They search the locker. The locker holds a notebook.")));

		verify(worlds).remember(gm, campaign, "The locker holds a notebook", Origin.INVENTED);
	}

	@Test
	void things_to_be_taken_are_taken_one_by_one() throws Exception {
		var book = UUID.randomUUID();
		when(bookshelf.find(eq(gm), any())).thenAnswer(call -> call.<List<Place>>getArgument(1).stream().filter(place -> place.book().equals(book))
				.map(place -> new PageRef(book, "Kettles", place.page(), "12")).toList());
		var id = start();
		var cue = improviseFinds(id, """
				{"id": "%s", "name": "Kettle", "amount": "2", "about": "Whistles.", "page": {"bookId": "%s", "book": "Anything", "page": 14, "printed": "x"}, "kept": true},
				{"name": "Lid", "page": {"bookId": "%s", "book": "Not theirs", "page": 1, "printed": null}}""".formatted(book, book, UUID.randomUUID()));
		var finds = evenings.of(gm, session).orElseThrow().cues().getLast().finds();

		assertThat(finds).extracting(EveningView.Find::kept).containsExactly(false, false);
		assertThat(finds).extracting(EveningView.Find::page).containsExactly(new PageRef(book, "Kettles", 14, "12"), null);

		atOnce(6, _ -> () -> evenings.keepFind(gm, id, cue, finds.getFirst().id()));
		send(gm, post("/api/evenings/{id}/cues/{cue}/finds/{find}/keep", id, cue, finds.getFirst().id()))
				.andExpect(jsonPath("$.cues[-1].finds[*].kept", contains(true, false)))
				.andExpect(jsonPath("$.log", contains("They took: Kettle (2).")));
		send(gm, post("/api/evenings/{id}/cues/{cue}/finds/{find}/keep", id, cue, UUID.randomUUID())).andExpect(status().isNotFound());

		when(bookshelf.find(eq(gm), any())).thenReturn(List.of());
		assertThat(evenings.of(gm, session).orElseThrow().cues().getLast().finds().getFirst().page()).isNull();
	}

	@Test
	void things_to_be_taken_are_checked_when_they_arrive() throws Exception {
		var id = start();
		for (var wrong : List.of("null", "{\"amount\": \"1\"}", "{\"name\": \"x\"},".repeat(8) + "{\"name\": \"x\"}")) {
			send(gm, post("/api/evenings/{id}/cues", id), FINDS.formatted(BOOTH, wrong)).andExpect(status().isUnprocessableContent());
		}
		improvise(id, "");
		assertThat(evenings.of(gm, session).orElseThrow().cues().getLast().finds()).isEmpty();
	}

	@Test
	void an_improvisation_without_a_note_or_thrown_away_changes_nothing_in_the_campaign() throws Exception {
		var id = start();
		send(gm, post("/api/evenings/{id}/cues/{cue}/keep", id, improvise(id, ""))).andExpect(status().isOk());
		send(gm, delete("/api/evenings/{id}/cues/{cue}", id, improvise(id, "Never mind"))).andExpect(jsonPath("$.cues", hasSize(1)));

		verify(worlds, never()).remember(any(), any(), any(), any());
	}

	@Test
	void scenes_and_secrets_deleted_meanwhile_are_left_out() throws Exception {
		var id = start();
		evenings.enter(gm, id, BOOTH);
		evenings.readUpTo(gm, id, BOOTH, 1);
		evenings.learn(gm, id, EMPTY_VAN);
		evenings.moveClockTo(gm, id, 1);
		improvise(id, "");
		var written = Stage.session(session, campaign);
		doReturn(new SessionView(session, campaign, 1, "Friday", "", "", List.of(), written.scenes().subList(1, 2), 2))
				.when(scripts).view(gm, session);
		var world = Stage.world(campaign);
		doReturn(new WorldView(world.campaign(), world.people(), List.of(), List.of())).when(worlds).view(gm, campaign);

		var evening = evenings.of(gm, session).orElseThrow();

		assertThat(evening.currentSceneId()).isNull();
		assertThat(evening.visited()).isEmpty();
		assertThat(evening.readUpTo()).isEmpty();
		assertThat(evening.learned()).isEmpty();
		assertThat(evening.hour()).isZero();
		assertThat(evening.log()).hasSize(2);
		assertThat(evening.cues()).singleElement().matches(cue -> cue.sceneId() == null && cue.read().equals("It opens."));
	}

	@Test
	void what_was_learned_in_one_session_is_still_known_in_the_next() throws Exception {
		var next = SessionId.random();
		doReturn(Stage.session(next, campaign)).when(scripts).view(gm, next);
		var first = start();
		evenings.learn(gm, first, EMPTY_VAN);

		var second = evenings.start(gm, next);
		assertThat(second.learned()).containsExactly(EMPTY_VAN);
		assertThat(evenings.learn(gm, second.id(), EMPTY_VAN).log()).isEmpty();
		evenings.learn(gm, second.id(), TRAITOR);
		assertThat(evenings.of(gm, session).orElseThrow().learned()).containsExactlyInAnyOrder(EMPTY_VAN, TRAITOR);

		assertThat(evenings.unlearn(gm, second.id(), EMPTY_VAN).learned()).containsExactly(TRAITOR);
		assertThat(evenings.of(gm, session).orElseThrow().learned()).containsExactly(TRAITOR);
		assertThat(evenings.of(gm, session).orElseThrow().log()).isEmpty();
	}

	@Test
	void what_players_know_can_be_asked_before_the_next_session_starts() throws Exception {
		assertThat(evenings.learned(gm, campaign)).isEmpty();
		evenings.learn(gm, start(), EMPTY_VAN);

		assertThat(evenings.learned(gm, campaign)).containsExactly(EMPTY_VAN);
		doThrow(new NotFoundException("Campaign")).when(worlds).view(stranger, campaign);
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> evenings.learned(stranger, campaign));
	}

	@Test
	void the_evening_that_was_played_last_stands_for_its_story_and_the_latest_story_comes_first() throws Exception {
		var next = anotherSession(campaign);
		var elsewhere = CampaignId.random();
		doReturn(Stage.world(elsewhere, "Cy")).when(worlds).view(gm, elsewhere);
		var other = anotherSession(elsewhere);
		var first = start();
		evenings.start(gm, next);
		evenings.start(gm, other);
		playedAt(session, "2026-01-01T20:00:00Z");
		playedAt(next, "2026-01-02T20:00:00Z");
		playedAt(other, "2026-01-03T20:00:00Z");

		send(gm, get("/api/evenings")).andExpect(status().isOk())
				.andExpect(jsonPath("$[*].campaignId", contains(elsewhere.value().toString(), campaign.value().toString())))
				.andExpect(jsonPath("$[*].sessionId", contains(other.value().toString(), next.value().toString())))
				.andExpect(jsonPath("$[*].at", contains("2026-01-03T20:00:00Z", "2026-01-02T20:00:00Z")));

		evenings.enter(gm, first, BOOTH);
		assertThat(evenings.lastPlayed(gm)).extracting(LastPlayed::sessionId).containsExactly(session, other);
		assertThat(evenings.lastPlayed(stranger)).isEmpty();
	}

	@Test
	void an_evening_from_before_anybody_took_note_comes_last() throws Exception {
		var elsewhere = CampaignId.random();
		doReturn(Stage.world(elsewhere, "Cy")).when(worlds).view(gm, elsewhere);
		start();
		evenings.start(gm, anotherSession(elsewhere));
		playedAt(session, null);

		send(gm, get("/api/evenings"))
				.andExpect(jsonPath("$[*].campaignId", contains(elsewhere.value().toString(), campaign.value().toString())))
				.andExpect(jsonPath("$[1].at").isEmpty());
	}

	@Test
	void going_back_into_an_evening_and_fighting_in_it_is_playing() throws Exception {
		var evening = start();
		playedAt(session, null);
		start();
		assertThat(evenings.lastPlayed(gm).getFirst().at()).isNotNull();

		playedAt(session, null);
		var battle = fight(evening);
		assertThat(evenings.lastPlayed(gm).getFirst().at()).isNotNull();

		playedAt(session, null);
		battles.end(gm, battle, "They got away.");
		assertThat(evenings.lastPlayed(gm).getFirst().at()).isNotNull();
	}

	@Test
	void a_secret_taken_back_everywhere_was_only_played_in_one_session() throws Exception {
		var next = anotherSession(campaign);
		evenings.learn(gm, start(), EMPTY_VAN);
		var second = evenings.start(gm, next).id();
		playedAt(session, null);
		playedAt(next, null);

		evenings.unlearn(gm, second, EMPTY_VAN);

		assertThat(evenings.lastPlayed(gm)).singleElement().matches(played -> played.sessionId().equals(next) && played.at() != null);
		assertThat(jdbc.sql("SELECT last_played_at FROM play.evening WHERE session_id = :session").param("session", session.value())
				.query((row, _) -> Optional.ofNullable(row.getObject(1))).single()).isEmpty();
	}

	private SessionId anotherSession(CampaignId of) {
		var another = SessionId.random();
		doReturn(Stage.session(another, of)).when(scripts).view(gm, another);
		return another;
	}

	private void playedAt(SessionId played, String at) {
		jdbc.sql("UPDATE play.evening SET last_played_at = :at::timestamptz WHERE session_id = :session")
				.param("at", at, Types.VARCHAR).param("session", played.value()).update();
	}

	@Test
	void a_fight_is_played_from_start_to_end() throws Exception {
		var evening = start();
		var battle = fight(evening);
		assertThat(fight(evening)).isEqualTo(battle);
		var mage = combatant(battle, "Mage");
		var ana = combatant(battle, "Ana");

		command(battle, "initiative", "\"combatantId\": \"%s\", \"score\": 99".formatted(ana)).andExpect(jsonPath("$.combatants[0].name").value("Ana"));
		command(battle, "damage", "\"combatantId\": \"%s\", \"track\": \"physical\", \"level\": 6".formatted(mage)).andExpect(status().isOk());
		command(battle, "move", "\"combatantId\": \"%s\", \"x\": 5, \"y\": 6".formatted(ana)).andExpect(status().isOk());
		command(battle, "out", "\"combatantId\": \"%s\", \"out\": true".formatted(ana)).andExpect(jsonPath("$.combatants[0].condition").value("OUT"));
		command(battle, "out", "\"combatantId\": \"%s\", \"out\": false".formatted(ana)).andExpect(status().isOk());
		send(gm, post("/api/battles/{id}/turn", battle)).andExpect(jsonPath("$.turnOf").value(ana.toString()));
		command(battle, "move", "\"combatantId\": \"%s\", \"x\": 10, \"y\": 6".formatted(ana)).andExpect(status().isUnprocessableContent());
		command(battle, "move", "\"combatantId\": \"%s\", \"x\": 1".formatted(ana)).andExpect(status().isBadRequest());
		command(battle, "hurt", "\"track\": \"stun\", \"blows\": [{\"combatantId\": \"%s\", \"amount\": 3}]".formatted(mage)).andExpect(status().isOk());
		command(battle, "condition", "\"combatantId\": \"%s\", \"condition\": \"Prone\", \"on\": true".formatted(mage)).andExpect(status().isOk());
		command(battle, "pool", "\"left\": 4").andExpect(jsonPath("$.pool").value(4));
		command(battle, "join", "\"personId\": \"%s\", \"name\": \"Backup\"".formatted(MAGE))
				.andExpect(jsonPath("$.combatants[?(@.name == 'Backup')].hidden").value(true));
		command(battle, "leave", "\"combatantId\": \"%s\"".formatted(ana)).andExpect(status().isUnprocessableContent());
		command(battle, "thing", "\"index\": 0, \"state\": \"BROKEN\"").andExpect(jsonPath("$.map.pieces[0].state").value("BROKEN"));
		command(battle, "thing", "\"index\": 0, \"state\": \"OPEN\"").andExpect(status().isUnprocessableContent());
		command(battle, "room", "\"index\": 0, \"unexplored\": false").andExpect(status().isNotFound());

		send(gm, get("/api/battles/{id}", battle))
				.andExpect(jsonPath("$.eveningId").value(evening.toString()))
				.andExpect(jsonPath("$.sceneId").value(DOCK.toString()))
				.andExpect(jsonPath("$.round").value(1))
				.andExpect(jsonPath("$.combatants[0].x").value(5))
				.andExpect(jsonPath("$.combatants[0].personId").isEmpty())
				.andExpect(jsonPath("$.combatants[0].profile").isEmpty())
				.andExpect(jsonPath("$.combatants[?(@.name == 'Mage')].condition").value("BADLY_HURT"))
				.andExpect(jsonPath("$.combatants[?(@.name == 'Mage')].damage.physical").value(6))
				.andExpect(jsonPath("$.combatants[?(@.name == 'Mage')].damage.stun").value(3))
				.andExpect(jsonPath("$.combatants[?(@.name == 'Mage')].marks[0]").value("Prone"))
				.andExpect(jsonPath("$.combatants[?(@.name == 'Mage')].profile.tracks[0].outAt").value(10))
				.andExpect(jsonPath("$.combatants[?(@.name == 'Mage')].personId").value(MAGE.toString()));

		command(battle, "end", "\"ending\": \"They run\"").andExpect(status().isOk());
		command(battle, "end", "\"ending\": \"They run\"")
				.andExpect(jsonPath("$.battleId").isEmpty())
				.andExpect(jsonPath("$.log", contains("A fight broke out: Ambush at the dock.", "How the fight ended: They run.")));
		send(gm, get("/api/battles/{id}", battle)).andExpect(status().isNotFound());
		command(battle, "move", "\"combatantId\": \"%s\", \"x\": 5, \"y\": 6".formatted(ana)).andExpect(status().isNotFound());
		assertThat(fight(evening)).isNotEqualTo(battle);
	}

	@Test
	void another_game_master_finds_nothing() throws Exception {
		var evening = start();
		var battle = fight(evening);
		var who = "\"combatantId\": \"%s\"".formatted(combatant(battle, "Ana"));
		var cue = improviseFinds(evening, "{\"name\": \"Key\"}");
		var scene = "{\"sceneId\": \"%s\"}".formatted(BOOTH);
		var before = evenings.of(gm, session);

		var attempts = new ArrayList<>(List.of(
				send(stranger, get("/api/sessions/{id}/evening", session.value())),
				send(stranger, post("/api/sessions/{id}/evening", session.value())),
				send(stranger, delete("/api/sessions/{id}/evening", session.value())),
				send(stranger, post("/api/evenings/{id}/scene", evening), scene),
				send(stranger, post("/api/evenings/{id}/reading", evening), "{\"sceneId\": \"%s\", \"upTo\": 1}".formatted(BOOTH)),
				send(stranger, post("/api/evenings/{id}/hour", evening), "{\"hour\": 1}"),
				send(stranger, post("/api/evenings/{id}/learned", evening), "{\"secretId\": \"%s\", \"learned\": true}".formatted(EMPTY_VAN)),
				send(stranger, post("/api/evenings/{id}/cues", evening), "{\"sceneId\": \"%s\", \"cue\": {\"read\": \"x\"}}".formatted(BOOTH)),
				send(stranger, post("/api/evenings/{id}/cues/{cue}/keep", evening, cue)),
				send(stranger, delete("/api/evenings/{id}/cues/{cue}", evening, cue)),
				send(stranger, post("/api/evenings/{id}/cues/{cue}/finds/{find}/keep", evening, cue, evenings.of(gm, session).orElseThrow().cues().getLast().finds().getFirst().id())),
				send(stranger, post("/api/evenings/{id}/log", evening), "{\"text\": \"x\"}"),
				send(stranger, post("/api/evenings/{id}/battle", evening), scene),
				send(stranger, get("/api/battles/{id}", battle)),
				send(stranger, post("/api/battles/{id}/undo", battle), "{\"what\": \"Ana moved\"}"),
				send(stranger, post("/api/battles/{id}/turn", battle))));
		for (var command : List.of("move|, \"x\": 1, \"y\": 1", "initiative|, \"score\": 1", "damage|, \"track\": \"stun\", \"level\": 1",
				"out|, \"out\": true", "hide|, \"hidden\": true", "thing|, \"index\": 0, \"state\": \"BROKEN\"", "room|, \"index\": 0, \"unexplored\": false", "end|, \"ending\": \"x\"")) {
			var parts = command.split("\\|");
			attempts.add(send(stranger, post("/api/battles/{id}/" + parts[0], battle), "{" + who + parts[1] + "}"));
		}

		for (var attempt : attempts) {
			attempt.andExpect(status().isNotFound());
		}
		assertThat(evenings.of(gm, session)).isEqualTo(before);
	}

	@Test
	void commands_given_at_the_same_time_are_all_kept() throws Exception {
		var evening = start();
		var battle = fight(evening);
		var tracks = List.of("physical", "stun");
		var foes = List.of(combatant(battle, "Mage"), combatant(battle, "Left guard"));

		atOnce(12, i -> () -> evenings.note(gm, evening, "Note " + i));
		atOnce(4, i -> () -> battles.damage(gm, battle, foes.get(i / 2), tracks.get(i % 2), 3));

		assertThat(evenings.of(gm, session).orElseThrow().log()).hasSize(13);
		assertThat(battles.view(gm, battle).combatants()).filteredOn(c -> c.personId() != null)
				.allMatch(c -> c.damage().equals(Map.of("physical", 3, "stun", 3)));
	}

	@Test
	void starting_twice_at_the_same_time_gives_one_evening_and_one_fight() throws Exception {
		var started = atOnce(6, _ -> () -> evenings.start(gm, session).id());
		assertThat(started).containsOnly(started.getFirst());

		var fights = atOnce(6, _ -> () -> battles.start(gm, started.getFirst(), DOCK).id());
		assertThat(fights).containsOnly(fights.getFirst());
		assertThat(evenings.of(gm, session).orElseThrow().log()).hasSize(1);
	}

	@Test
	void players_follow_the_table_without_signing_in() throws Exception {
		var battle = fight(start());
		var ana = combatant(battle, "Ana");

		try (var table = watch(battle)) {
			assertThat(table.contentType()).startsWith("text/event-stream");
			assertThat(table.nextTable()).contains("Ana", "Mage");
			battles.move(gm, battle, ana, 6, 6);
			assertThat(JsonPath.<List<Integer>>read(table.nextTable(), "$.tokens[?(@.name == 'Ana')].x")).containsExactly(6);

			mvc.perform(get("/api/table/{code}", code(battle))).andExpect(status().isOk()).andExpect(jsonPath("$.tokens", hasSize(4)));
			var code = code(battle);
			battles.end(gm, battle, "They run");

			assertThat(table.next().name()).isEqualTo("closed");
			table.expectEnd();
			mvc.perform(get("/api/table/{code}", code)).andExpect(status().isNotFound());
			try (var late = new TableStream(port, code)) {
				assertThat(late.status()).isEqualTo(404);
			}
		}
	}

	@Test
	void nothing_about_someone_hidden_reaches_the_table() throws Exception {
		var battle = fight(start());
		var mage = combatant(battle, "Mage");
		battles.hide(gm, battle, mage, true);

		try (var table = watch(battle)) {
			var first = table.nextTable();
			battles.move(gm, battle, mage, 5, 5);
			battles.setInitiative(gm, battle, mage, 99);
			battles.nextTurn(gm, battle);
			battles.damage(gm, battle, mage, "stun", 9);
			battles.move(gm, battle, combatant(battle, "Ana"), 6, 6);
			var second = table.nextTable();

			assertThat(first).contains("Left guard").doesNotContain("Mage", mage.toString(), MAGE.toString());
			assertThat(second).doesNotContain("Mage", mage.toString(), MAGE.toString()).contains("\"x\":6");
			mvc.perform(get("/api/table/{code}", code(battle)))
					.andExpect(result -> assertThat(result.getResponse().getContentAsString()).doesNotContain("Mage", mage.toString()));

			battles.hide(gm, battle, mage, false);
			assertThat(table.nextTable()).contains("Mage");
		}
	}

	@Test
	void the_picture_of_the_place_keeps_unseen_rooms_dark() throws Exception {
		var picture = UUID.randomUUID();
		doReturn(Stage.sessionOnAPicture(session, campaign, picture)).when(scripts).view(gm, session);
		doReturn(new byte[] {1}).when(pictures).darkened(gm, picture, List.of(new Area(0.5, 0, 0.5, 0.5)));
		doReturn(new byte[] {2}).when(pictures).darkened(gm, picture, List.of());
		var battle = fight(start());
		var code = code(battle);
		var before = battles.table(code).view().picture();

		mvc.perform(get("/api/table/{code}", code)).andExpect(result -> assertThat(result.getResponse().getContentAsString()).doesNotContain(picture.toString(), "Vault"));
		mvc.perform(get("/api/table/{code}/picture", code)).andExpect(status().isOk()).andExpect(content().contentType(MediaType.IMAGE_JPEG)).andExpect(content().bytes(new byte[] {1}));
		command(battle, "room", "\"index\": 0, \"unexplored\": false").andExpect(status().isOk());

		mvc.perform(get("/api/table/{code}/picture", code)).andExpect(content().bytes(new byte[] {2}));
		assertThat(battles.table(code).view().picture()).isNotEqualTo(before);
		assertThat(users.inUse(List.of(picture, UUID.randomUUID()))).containsExactly(picture);
		battles.end(gm, battle, "They run");
		assertThat(users.inUse(List.of(picture))).isEmpty();
	}

	@Test
	void a_place_without_a_picture_has_none_to_show() throws Exception {
		mvc.perform(get("/api/table/{code}/picture", code(fight(start())))).andExpect(status().isNotFound());
		mvc.perform(get("/api/table/{code}/picture", "nothing")).andExpect(status().isNotFound());
	}

	@Test
	void a_change_that_was_rolled_back_is_never_shown() throws Exception {
		var battle = fight(start());
		var ana = combatant(battle, "Ana");

		try (var table = watch(battle)) {
			table.nextTable();
			transaction.executeWithoutResult(status -> {
				battles.move(gm, battle, ana, 9, 7);
				status.setRollbackOnly();
			});
			battles.move(gm, battle, ana, 6, 6);

			assertThat(JsonPath.<List<Integer>>read(table.nextTable(), "$.tokens[?(@.name == 'Ana')].x")).containsExactly(6);
		}
	}

	@Test
	void a_screen_that_stops_reading_delays_nobody() throws Exception {
		doReturn(Stage.sessionOnACrowdedMap(session, campaign)).when(scripts).view(gm, session);
		var battle = fight(start());
		var ana = combatant(battle, "Ana");

		try (var stuck = new Socket(); var table = watch(battle)) {
			stuck.setReceiveBufferSize(1_024);
			stuck.connect(new InetSocketAddress("localhost", port));
			stuck.getOutputStream().write("GET /api/table/%s/stream HTTP/1.1\r\nHost: localhost\r\n\r\n".formatted(code(battle)).getBytes(StandardCharsets.US_ASCII));
			for (var i = 0; i < 1_000; i++) {
				battles.move(gm, battle, ana, i % 10, 5);
			}
			battles.move(gm, battle, ana, 3, 7);

			var y = 5;
			while (y != 7) {
				y = JsonPath.<List<Integer>>read(table.nextTable(), "$.tokens[?(@.name == 'Ana')].y").getFirst();
			}
		}
	}

	@Test
	void screens_that_went_away_make_room_for_others() throws Exception {
		var battle = fight(start());
		var screens = new ArrayList<TableStream>();
		for (var i = 0; i < 20; i++) {
			screens.add(watch(battle));
		}
		try (var refused = new TableStream(port, code(battle))) {
			assertThat(refused.status()).isEqualTo(429);
		}

		screens.forEach(TableStream::close);

		await().until(() -> {
			try (var table = new TableStream(port, code(battle))) {
				return table.status() == 200;
			}
		});
	}

	@Test
	void removing_the_session_removes_its_evening_and_closes_the_table(Scenario scenario) throws Exception {
		var battle = fight(start());

		try (var table = watch(battle)) {
			table.nextTable();
			scenario.publish(new SessionRemoved(session)).andWaitForStateChange(() -> evenings.of(gm, session).isEmpty(), gone -> gone).andVerify(gone -> assertThat(gone).isTrue());

			assertThat(table.next().name()).isEqualTo("closed");
		}
	}

	@Test
	void removing_the_account_removes_its_evenings_and_closes_the_table(Scenario scenario) throws Exception {
		var battle = fight(start());

		try (var table = watch(battle)) {
			table.nextTable();
			scenario.publish(new AccountRemoved(gm)).andWaitForStateChange(() -> evenings.of(gm, session).isEmpty(), gone -> gone).andVerify(gone -> assertThat(gone).isTrue());

			assertThat(table.next().name()).isEqualTo("closed");
		}
	}

	@Test
	void removing_the_campaign_removes_its_evenings(Scenario scenario) throws Exception {
		start();

		scenario.publish(new CampaignRemoved(campaign)).andWaitForStateChange(() -> evenings.of(gm, session).isEmpty(), gone -> gone)
				.andVerify(gone -> assertThat(gone).isTrue());
	}

	private UUID start() throws Exception {
		return id(send(gm, post("/api/sessions/{id}/evening", session.value())), "$.id");
	}

	private UUID fight(UUID evening) throws Exception {
		return id(send(gm, post("/api/evenings/{id}/battle", evening), "{\"sceneId\": \"%s\"}".formatted(DOCK)), "$.id");
	}

	private UUID improvise(UUID evening, String note) throws Exception {
		return id(send(gm, post("/api/evenings/{id}/cues", evening), """
				{"sceneId": "%s", "cue": {"prompt": "They search the locker", "read": "It opens.",
				 "lines": [{"who": "Guard", "say": "Hey!", "how": "loud"}], "note": "%s"}}""".formatted(BOOTH, note)), "$.cues[-1].id");
	}

	private UUID improviseFinds(UUID evening, String finds) throws Exception {
		return id(send(gm, post("/api/evenings/{id}/cues", evening), FINDS.formatted(BOOTH, finds)), "$.cues[-1].id");
	}

	private ResultActions command(UUID battle, String command, String body) throws Exception {
		return send(gm, post("/api/battles/{id}/" + command, battle), "{" + body + "}");
	}

	private UUID combatant(UUID battle, String name) {
		return battles.view(gm, battle).combatants().stream().filter(c -> c.name().equals(name)).findFirst().orElseThrow().id();
	}

	private String code(UUID battle) {
		return battles.view(gm, battle).tableCode();
	}

	private TableStream watch(UUID battle) throws Exception {
		var table = new TableStream(port, code(battle));
		assertThat(table.status()).isEqualTo(200);
		return table;
	}

	private static <T> List<T> atOnce(int times, IntFunction<Callable<T>> command) throws Exception {
		try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
			var results = new ArrayList<T>();
			for (var running : pool.invokeAll(IntStream.range(0, times).mapToObj(command).toList())) {
				results.add(running.get());
			}
			return results;
		}
	}

	private ResultActions send(GmId as, MockHttpServletRequestBuilder request) throws Exception {
		return mvc.perform(request.with(user(as.value().toString())).with(csrf()));
	}

	private ResultActions send(GmId as, MockHttpServletRequestBuilder request, String body) throws Exception {
		return send(as, request.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private static UUID id(ResultActions answer, String path) throws Exception {
		answer.andExpect(status().isOk());
		return UUID.fromString(JsonPath.read(answer.andReturn().getResponse().getContentAsString(), path));
	}

	@Test
	void steps_of_a_fight_are_taken_back_one_by_one() throws Exception {
		var battle = fight(start());
		var ana = "\"combatantId\": \"%s\"".formatted(combatant(battle, "Ana"));
		var mage = "\"combatantId\": \"%s\"".formatted(combatant(battle, "Mage"));
		send(gm, get("/api/battles/{id}", battle)).andExpect(jsonPath("$.undo").isEmpty());

		command(battle, "move", ana + ", \"x\": 5, \"y\": 6").andExpect(jsonPath("$.undo").value("Ana moved"));
		command(battle, "move", ana + ", \"x\": 5, \"y\": 6").andExpect(status().isOk());
		command(battle, "move", ana + ", \"x\": 99, \"y\": 6").andExpect(status().isUnprocessableContent());
		command(battle, "side", mage + ", \"side\": \"PLAYERS\"")
				.andExpect(jsonPath("$.undo").value("Mage changed sides"))
				.andExpect(jsonPath("$.combatants[?(@.name == 'Mage')].side", contains("PLAYERS")));
		command(battle, "area", "\"name\": \"Fog\", \"shape\": \"CIRCLE\", \"x\": 4, \"y\": 4, \"size\": 2, \"width\": 1, \"angle\": 0")
				.andExpect(jsonPath("$.areas[0].name").value("Fog"));

		undo(battle, "Ana moved").andExpect(status().isConflict());
		undo(battle, "Fog left on the map").andExpect(jsonPath("$.areas", hasSize(0))).andExpect(jsonPath("$.undo").value("Mage changed sides"));
		undo(battle, "Mage changed sides").andExpect(jsonPath("$.combatants[?(@.name == 'Mage')].side", contains("FOES")));
		undo(battle, "Ana moved").andExpect(jsonPath("$.combatants[?(@.name == 'Ana')].x", contains(1))).andExpect(jsonPath("$.undo").isEmpty());
		undo(battle, "Ana moved").andExpect(status().isUnprocessableContent());
	}

	@Test
	void the_table_sees_a_step_taken_back() throws Exception {
		var battle = fight(start());
		var ana = combatant(battle, "Ana");

		try (var table = watch(battle)) {
			table.nextTable();
			battles.move(gm, battle, ana, 6, 6);
			table.nextTable();
			battles.undo(gm, battle, "Ana moved");

			assertThat(JsonPath.<List<Integer>>read(table.nextTable(), "$.tokens[?(@.name == 'Ana')].x")).containsExactly(1);
		}
	}

	@Test
	void only_the_latest_steps_are_remembered_and_only_while_the_fight_lasts() throws Exception {
		var battle = fight(start());
		var ana = combatant(battle, "Ana");
		for (var i = 0; i < 60; i++) {
			battles.move(gm, battle, ana, i % 10, 5);
		}
		assertThat(rememberedSteps(battle)).isEqualTo(50);

		battles.end(gm, battle, "They run");

		assertThat(rememberedSteps(battle)).isZero();
	}

	@Test
	void an_area_is_moved_and_lifted_and_an_ally_joins() throws Exception {
		var battle = fight(start());
		var fog = id(command(battle, "area", "\"name\": \"Fog\", \"shape\": \"CIRCLE\", \"x\": 4, \"y\": 4, \"size\": 2, \"width\": 1, \"angle\": 0"), "$.areas[0].id");

		command(battle, "area", "\"id\": \"%s\", \"name\": \"Fog\", \"shape\": \"CIRCLE\", \"x\": 6.5, \"y\": 4, \"size\": 2, \"width\": 1, \"angle\": 0".formatted(fog))
				.andExpect(jsonPath("$.areas", hasSize(1))).andExpect(jsonPath("$.areas[0].x").value(6.5));
		mvc.perform(get("/api/table/{code}", code(battle))).andExpect(jsonPath("$.areas[0].name").value("Fog"));
		command(battle, "lift", "\"areaId\": \"%s\"".formatted(fog)).andExpect(jsonPath("$.areas", hasSize(0)));

		command(battle, "join", "\"personId\": \"%s\", \"name\": \"Friend\", \"side\": \"PLAYERS\"".formatted(MAGE))
				.andExpect(jsonPath("$.combatants[?(@.name == 'Friend')].hidden", contains(false)));
		mvc.perform(get("/api/table/{code}", code(battle))).andExpect(jsonPath("$.tokens[?(@.ally == true)].name", contains("Friend")));
	}

	@Test
	void two_kinds_of_damage_are_dealt_healed_and_taken_back() throws Exception {
		doReturn(Stage.TWO_KINDS).when(rulesets).combatProfile(any(), any());
		var battle = fight(start());
		var mage = combatant(battle, "Mage");
		var toMage = "\"blows\": [{\"combatantId\": \"%s\", \"amount\": 5}]".formatted(mage);
		var theMage = "$.combatants[?(@.name == 'Mage')]";

		send(gm, get("/api/battles/{id}", battle))
				.andExpect(jsonPath(theMage + ".grave.skin", contains(0)))
				.andExpect(jsonPath(theMage + ".profile.tracks[0].grades.lighter", contains("Bruises")))
				.andExpect(jsonPath(theMage + ".profile.tracks[0].grades.graver", contains("Wounds")))
				.andExpect(jsonPath(theMage + ".profile.tracks[0].grades.lighterHalved", contains(true)))
				.andExpect(jsonPath(theMage + ".profile.tracks[1].decides", contains(false)));
		command(battle, "hurt", "\"track\": \"skin\", " + toMage)
				.andExpect(jsonPath(theMage + ".damage.skin", contains(3)))
				.andExpect(jsonPath("$.undo").value("Damage to Mage: Bruises"));
		command(battle, "hurt", "\"track\": \"skin\", \"grave\": true, \"area\": true, " + toMage)
				.andExpect(jsonPath(theMage + ".damage.skin", contains(5)))
				.andExpect(jsonPath(theMage + ".grave.skin", contains(5)))
				.andExpect(jsonPath(theMage + ".condition", contains("OUT")))
				.andExpect(jsonPath("$.undo").value("Damage to Mage: Wounds"));
		command(battle, "hurt", "\"track\": \"skin\", \"grave\": true, " + toMage.replace("\"amount\": 5", "\"amount\": -1"))
				.andExpect(jsonPath("$.undo").value("Healing to Mage: Wounds"));
		command(battle, "hurt", "\"track\": \"nerve\", \"spent\": true, " + toMage)
				.andExpect(jsonPath("$.undo").value("Nerve spent by Mage: Bruises"));

		undo(battle, "Nerve spent by Mage: Bruises").andExpect(jsonPath(theMage + ".damage.nerve", contains(0)));
		undo(battle, "Healing to Mage: Wounds").andExpect(jsonPath(theMage + ".grave.skin", contains(5)));
		undo(battle, "Damage to Mage: Wounds")
				.andExpect(jsonPath(theMage + ".damage.skin", contains(3)))
				.andExpect(jsonPath(theMage + ".grave.skin", contains(0)));
	}

	@Test
	void a_kind_of_damage_that_does_not_fit_is_refused_and_changes_nothing() throws Exception {
		var battle = fight(start());
		var blow = "\"track\": \"physical\", \"blows\": [{\"combatantId\": \"%s\", \"amount\": 1}]".formatted(combatant(battle, "Mage"));

		command(battle, "hurt", blow + ", \"grave\": true").andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value("Physical has only one kind of damage."));
		command(battle, "hurt", blow + ", \"spent\": true").andExpect(status().isUnprocessableContent());
		command(battle, "hurt", blow + ", \"grave\": true, \"spent\": true").andExpect(status().isUnprocessableContent());
		send(gm, get("/api/battles/{id}", battle)).andExpect(jsonPath("$.undo").isEmpty());

		command(battle, "hurt", blow + ", \"grave\": false, \"spent\": null").andExpect(jsonPath("$.undo").value("Damage to Mage"));
	}

	private ResultActions undo(UUID battle, String what) throws Exception {
		return send(gm, post("/api/battles/{id}/undo", battle), "{\"what\": \"%s\"}".formatted(what));
	}

	private int rememberedSteps(UUID battle) {
		return jdbc.sql("SELECT count(*) FROM play.battle_step WHERE battle_id = :battle").param("battle", battle).query(Integer.class).single();
	}
}
