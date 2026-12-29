package ch.gdevxy.gemumasuta.script;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.awaitility.Awaitility.await;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.illustration.PictureUsers;
import ch.gdevxy.gemumasuta.illustration.PicturesOfPlaces;
import ch.gdevxy.gemumasuta.illustration.PicturesOfPlaces.Place;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.application.ScriptService;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.Track;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds;
import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.Scenario;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;

@ApplicationModuleTest(extraIncludes = "shared")
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@ActiveProfiles("test")
@TestInstance(TestInstance.Lifecycle.PER_METHOD)
class ScriptModuleTest {

	private static final String HEAD = """
			{"title": "%s", "recap": "Before", "opening": "It rains.", "timeline": [{"at": "22:00", "what": "The van leaves"}],
			 "sceneOrder": [%s], "version": %d}""";

	@MockitoBean
	Worlds worlds;
	@MockitoBean
	Bookshelf bookshelf;
	@MockitoBean
	PicturesOfPlaces pictures;
	@Autowired
	MockMvc mvc;
	@Autowired
	Scripts scripts;
	@Autowired
	PictureUsers users;

	@Autowired
	ScriptService service;
	@Autowired
	TransactionTemplate transaction;
	@Autowired
	JdbcClient jdbc;

	private final GmId gm = new GmId(UUID.randomUUID());
	private final GmId stranger = new GmId(UUID.randomUUID());
	private final CampaignId campaign = CampaignId.random();
	private final UUID ann = UUID.randomUUID();
	private final UUID bob = UUID.randomUUID();
	private final UUID secret = UUID.randomUUID();

	@BeforeEach
	void a_campaign_with_two_people_and_a_secret() {
		doThrow(new NotFoundException("Campaign")).when(worlds).view(any(), any());
		campaignHas(List.of(ann, bob), List.of(secret));
	}

	@Test
	void a_session_is_written_and_read_back() throws Exception {
		var body = """
				{"title": "Friday", "recap": "", "opening": "It rains.", "timeline": [{"at": "22:00", "what": "The van leaves"}],
				 "scenes": [%s, %s]}""".formatted(scene("The booth"), scene("The dock"));

		var id = id(send(gm, post("/api/campaigns/{id}/sessions", campaign.value()), body).andExpect(status().isOk()));

		send(gm, get("/api/sessions/{id}", id))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.campaignId").value(campaign.value().toString()))
				.andExpect(jsonPath("$.number").value(1))
				.andExpect(jsonPath("$.version").value(1))
				.andExpect(jsonPath("$.timeline[0].what").value("The van leaves"))
				.andExpect(jsonPath("$.scenes[*].name", contains("The booth", "The dock")))
				.andExpect(jsonPath("$.scenes[0].pictureId").isEmpty())
				.andExpect(jsonPath("$.scenes[0].lookCloser[0].text").value("Still warm"))
				.andExpect(jsonPath("$.scenes[0].notes[0].text").value("Hard"))
				.andExpect(jsonPath("$.scenes[0].fight.map.pieces[0].kind").value("WALL"))
				.andExpect(jsonPath("$.scenes[0].fight.foes[0].name").value("Bob"))
				.andExpect(jsonPath("$.scenes[0].fight.playerSpots[0].y").value(5));
	}

	@Test
	void sessions_are_numbered_within_their_campaign() throws Exception {
		session("One");
		session("Two", "The booth");

		send(gm, get("/api/campaigns/{id}/sessions", campaign.value()))
				.andExpect(jsonPath("$[*].number", contains(1, 2)))
				.andExpect(jsonPath("$[*].title", contains("One", "Two")))
				.andExpect(jsonPath("$[1].scenes").value(1));
	}

	@Test
	void sessions_written_at_the_same_time_get_different_numbers() throws Exception {
		try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
			var numbers = IntStream.range(0, 8).mapToObj(i -> pool.submit(() -> session("Session " + i).number())).toList();
			var given = numbers.stream().map(number -> {
				try {
					return number.get();
				} catch (Exception e) {
					throw new IllegalStateException(e);
				}
			});
			assertThat(given).containsExactlyInAnyOrder(1, 2, 3, 4, 5, 6, 7, 8);
		}
	}

	@Test
	void rewriting_the_head_reorders_scenes_and_refuses_an_old_version() throws Exception {
		var session = session("Friday", "The booth", "The dock");
		var order = "\"%s\", \"%s\"".formatted(session.scenes().get(1).id(), session.scenes().get(0).id());

		send(gm, put("/api/sessions/{id}", session.id().value()), HEAD.formatted("Saturday", order, 1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Saturday"))
				.andExpect(jsonPath("$.version").value(2))
				.andExpect(jsonPath("$.scenes[*].name", contains("The dock", "The booth")));
		send(gm, put("/api/sessions/{id}", session.id().value()), HEAD.formatted("Sunday", order, 1)).andExpect(status().isConflict());
		assertThat(scripts.view(gm, session.id()).title()).isEqualTo("Saturday");
	}

	@Test
	void an_order_only_needs_to_name_the_scenes_it_knows() throws Exception {
		var session = session("Friday", "The booth", "The dock", "The bar");
		var bar = session.scenes().getLast().id();

		send(gm, put("/api/sessions/{id}", session.id().value()), HEAD.formatted("Friday", "\"%s\", \"%s\", \"%s\"".formatted(UUID.randomUUID(), bar, bar), 1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.scenes[*].name", contains("The bar", "The booth", "The dock")));
		send(gm, put("/api/sessions/{id}", session.id().value()), HEAD.formatted("Friday", "", 2).replace("\"sceneOrder\": []", "\"sceneOrder\": null"))
				.andExpect(jsonPath("$.scenes[*].name", contains("The bar", "The booth", "The dock")));
	}

	@Test
	void editing_one_scene_never_conflicts_with_another_scene_or_the_session() throws Exception {
		var session = session("Friday", "The booth", "The dock");
		var booth = session.scenes().get(0).id();
		var dock = session.scenes().get(1).id();

		send(gm, put("/api/sessions/{id}/scenes/{scene}", session.id().value(), booth), versioned(scene("The bar"), 1))
				.andExpect(status().isOk()).andExpect(jsonPath("$.version").value(2));
		send(gm, put("/api/sessions/{id}/scenes/{scene}", session.id().value(), dock), versioned(scene("The pier"), 1)).andExpect(status().isOk());
		send(gm, put("/api/sessions/{id}/scenes/{scene}", session.id().value(), booth), versioned(scene("Old"), 1)).andExpect(status().isConflict());

		assertThat(scripts.view(gm, session.id()).version()).isEqualTo(1);
		assertThat(scripts.view(gm, session.id()).scenes()).extracting(SessionView.SceneView::name).containsExactly("The bar", "The pier");
	}

	@Test
	void scenes_are_added_at_the_end_and_removed() throws Exception {
		var session = session("Friday", "The booth");
		var added = id(send(gm, post("/api/sessions/{id}/scenes", session.id().value()), scene("The dock")).andExpect(status().isOk()));
		assertThat(scripts.view(gm, session.id()).scenes()).extracting(SessionView.SceneView::name).containsExactly("The booth", "The dock");

		send(gm, delete("/api/sessions/{id}/scenes/{scene}", session.id().value(), added)).andExpect(status().isNoContent());

		assertThat(scripts.view(gm, session.id()).scenes()).extracting(SessionView.SceneView::name).containsExactly("The booth");
	}

	@Test
	void an_empty_scene_is_added_and_gets_its_name_later() throws Exception {
		var session = session("Friday");

		var added = id(send(gm, post("/api/sessions/{id}/scenes", session.id().value()), scene("")).andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("")));
		send(gm, put("/api/sessions/{id}/scenes/{scene}", session.id().value(), added), versioned(scene("The dock"), 1))
				.andExpect(status().isOk()).andExpect(jsonPath("$.name").value("The dock"));
	}

	@Test
	void a_scene_has_an_atmosphere_until_it_is_taken_away() throws Exception {
		var session = session("Friday");
		var scenes = "/api/sessions/%s/scenes".formatted(session.id().value());

		var id = id(send(gm, post(scenes), atmospheric("""
				{"time": "NIGHT", "season": "WINTER", "weather": "SNOW"}""", 0)).andExpect(jsonPath("$.atmosphere.weather").value("SNOW")));
		send(gm, get("/api/sessions/{id}", session.id().value()))
				.andExpect(jsonPath("$.scenes[0].atmosphere.time").value("NIGHT"))
				.andExpect(jsonPath("$.scenes[0].atmosphere.season").value("WINTER"))
				.andExpect(jsonPath("$.scenes[0].atmosphere.weather").value("SNOW"));
		send(gm, put(scenes + "/" + id), atmospheric("""
				{"time": "DAY", "season": "SUMMER", "weather": "CLEAR"}""", 1)).andExpect(jsonPath("$.atmosphere.season").value("SUMMER"));
		send(gm, put(scenes + "/" + id), atmospheric("{\"time\": \"DAY\"}", 2)).andExpect(jsonPath("$.atmosphere.time").value("DAY"))
				.andExpect(jsonPath("$.atmosphere.season").isEmpty()).andExpect(jsonPath("$.atmosphere.weather").isEmpty());
		send(gm, put(scenes + "/" + id), atmospheric("null", 3)).andExpect(status().isOk()).andExpect(jsonPath("$.atmosphere").isEmpty());
		send(gm, put(scenes + "/" + id), atmospheric("""
				{"season": "SUMMER"}""", 4)).andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value("The time of day is missing"));
	}

	@Test
	void a_scene_keeps_its_music_until_it_is_changed() throws Exception {
		var session = session("Friday");
		var scenes = "/api/sessions/%s/scenes".formatted(session.id().value());
		var id = id(send(gm, post(scenes), scene("The yard")).andExpect(jsonPath("$.music").isEmpty()));

		send(gm, put(scenes + "/" + id), musical("[{\"title\": \"Rain\", \"link\": \"https://example.org/rain\", \"during\": \"FIGHT\"}]", 1))
				.andExpect(jsonPath("$.music[0].id").isNotEmpty()).andExpect(jsonPath("$.music[0].during").value("FIGHT"));
		send(gm, put(scenes + "/" + id), versioned(scene("The dock"), 2)).andExpect(jsonPath("$.music[0].link").value("https://example.org/rain"));
		var now = scripts.view(gm, session.id()).scenes().getFirst();
		assertThat(scripts.rewriteScene(gm, session.id(), id, draft("The pier"), now.version()).music()).isEqualTo(now.music()).hasSize(1);
		send(gm, put(scenes + "/" + id), musical("[]", 4)).andExpect(status().isOk()).andExpect(jsonPath("$.music").isEmpty());
	}

	@Test
	void a_scene_can_be_written_with_its_music() {
		var rain = new Track(UUID.randomUUID(), "Rain", "", "", null, Track.During.SCENE);
		var plain = draft("The pier");
		var scene = new Scripts.NewScene("The pier", "", plain.mood(), null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), null, List.of(rain));

		assertThat(scripts.check(scene).music()).containsExactly(rain);
		var written = scripts.create(gm, new Scripts.NewSession(campaign, "Friday", "", "", List.of(), List.of(scene, plain)));
		assertThat(scripts.view(gm, written.id()).scenes()).extracting(SessionView.SceneView::music).containsExactly(List.of(rain), List.of());
	}

	@Test
	void a_broken_rule_is_explained() throws Exception {
		var session = session("Friday");

		send(gm, post("/api/sessions/{id}/scenes", session.id().value()), scene("x".repeat(301)))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value("The name of the scene is too long: 301 characters, and 300 is the most"));
	}

	@Test
	void deleted_people_and_secrets_disappear_from_scenes() {
		var session = session("Friday", "The booth");

		campaignHas(List.of(ann), List.of());

		var scene = scripts.view(gm, session.id()).scenes().getFirst();
		assertThat(scene.people()).containsExactly(ann);
		assertThat(scene.secrets()).isEmpty();
		assertThat(scene.fight().foes()).isEmpty();
	}

	@Test
	void a_scene_is_saved_without_people_and_secrets_that_are_gone() throws Exception {
		var session = session("Friday", "The booth");
		campaignHas(List.of(), List.of());

		send(gm, put("/api/sessions/{id}/scenes/{scene}", session.id().value(), session.scenes().getFirst().id()), versioned(scene("The bar"), 1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("The bar"))
				.andExpect(jsonPath("$.people", hasSize(0)))
				.andExpect(jsonPath("$.secrets", hasSize(0)))
				.andExpect(jsonPath("$.fight.foes", hasSize(0)));
		send(gm, post("/api/sessions/{id}/scenes", session.id().value()), scene("The dock")).andExpect(status().isOk());

		campaignHas(List.of(ann, bob), List.of(secret));
		assertThat(scripts.view(gm, session.id()).scenes()).allMatch(scene -> scene.people().isEmpty() && scene.secrets().isEmpty());
	}

	@Test
	void another_game_master_finds_nothing() throws Exception {
		var session = session("Friday", "The booth");
		var id = session.id().value();
		var scene = session.scenes().getFirst().id();

		for (var attempt : List.of(
				send(stranger, get("/api/campaigns/{id}/sessions", campaign.value())),
				send(stranger, post("/api/campaigns/{id}/sessions", campaign.value()), "{\"title\": \"Mine\"}"),
				send(stranger, get("/api/sessions/{id}", id)),
				send(stranger, put("/api/sessions/{id}", id), HEAD.formatted("Mine", "\"" + scene + "\"", 1)),
				send(stranger, delete("/api/sessions/{id}", id)),
				send(stranger, post("/api/sessions/{id}/scenes", id), scene("Mine")),
				send(stranger, put("/api/sessions/{id}/scenes/{scene}", id, scene), versioned(scene("Mine"), 1)),
				send(stranger, delete("/api/sessions/{id}/scenes/{scene}", id, scene)))) {
			attempt.andExpect(status().isNotFound());
		}
		assertThat(scripts.view(gm, session.id())).isEqualTo(session);
	}

	@Test
	void a_scene_is_only_found_in_its_own_session() throws Exception {
		var scene = session("Friday", "The booth").scenes().getFirst().id();
		var other = session("Saturday").id().value();

		send(gm, delete("/api/sessions/{id}/scenes/{scene}", other, scene)).andExpect(status().isNotFound());
	}

	@Test
	void deleting_a_session_tells_the_other_contexts(Scenario scenario) throws Exception {
		var session = session("Friday", "The booth").id();

		scenario.stimulate(() -> {
			try {
				return send(gm, delete("/api/sessions/{id}", session.value())).andExpect(status().isNoContent());
			} catch (Exception e) {
				throw new IllegalStateException(e);
			}
		}).andWaitForEventOfType(SessionRemoved.class).toArriveAndVerify(event -> assertThat(event.sessionId()).isEqualTo(session));

		send(gm, get("/api/sessions/{id}", session.value())).andExpect(status().isNotFound());
	}

	@Test
	void removing_the_campaign_removes_its_sessions(Scenario scenario) throws Exception {
		var session = session("Friday", "The booth").id();

		scenario.publish(new CampaignRemoved(campaign))
				.andWaitForEventOfType(SessionRemoved.class).matching(event -> event.sessionId().equals(session))
				.toArrive();

		send(gm, get("/api/sessions/{id}", session.value())).andExpect(status().isNotFound());
	}

	@Test
	void removing_the_account_removes_every_session_and_nobody_elses(Scenario scenario) throws Exception {
		var one = session("Friday", "The booth").id();
		var two = session("Saturday").id();
		var sameStory = worlds.view(gm, campaign);
		doReturn(sameStory).when(worlds).view(stranger, campaign);
		var kept = scripts.create(stranger, new Scripts.NewSession(campaign, "Sunday", "", "", List.of(), List.of())).id();

		scenario.publish(new AccountRemoved(gm))
				.andWaitForStateChange(() -> jdbc.sql("SELECT count(*) FROM script.session WHERE owner_id = :gm").param("gm", gm.value()).query(Integer.class).single(), count -> count == 0)
				.andExpect(SessionRemoved.class).matching(event -> event.sessionId().equals(two)).toArrive();

		for (var gone : List.of(one, two)) {
			send(gm, get("/api/sessions/{id}", gone.value())).andExpect(status().isNotFound());
		}
		send(stranger, get("/api/sessions/{id}", kept.value())).andExpect(status().isOk());
	}

	@Test
	void a_session_written_while_its_campaign_is_removed_goes_with_it() throws Exception {
		try (var other = Executors.newVirtualThreadPerTaskExecutor()) {
			var removal = new AtomicReference<Future<?>>();
			var written = transaction.execute(_ -> {
				var session = session("Friday");
				removal.set(other.submit(() -> service.removeAll(campaign)));
				untilSomeoneWaitsForALock();
				return session;
			});

			removal.get().get();

			assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> scripts.view(gm, written.id()));
		}
	}

	@Test
	void a_session_cannot_be_written_once_its_campaign_is_removed() throws Exception {
		try (var other = Executors.newVirtualThreadPerTaskExecutor()) {
			var writing = new AtomicReference<Future<SessionView>>();
			transaction.executeWithoutResult(_ -> {
				service.removeAll(campaign);
				writing.set(other.submit(() -> session("Friday")));
				untilSomeoneWaitsForALock();
				doThrow(new NotFoundException("Campaign")).when(worlds).view(gm, campaign);
			});

			assertThatExceptionOfType(ExecutionException.class).isThrownBy(() -> writing.get().get())
					.withCauseInstanceOf(NotFoundException.class);
		}
	}

	@Test
	void a_session_that_is_held_is_removed_only_afterwards() throws Exception {
		var session = session("Friday").id();
		try (var other = Executors.newVirtualThreadPerTaskExecutor()) {
			var removal = new AtomicReference<Future<?>>();
			transaction.executeWithoutResult(_ -> {
				scripts.hold(gm, session);
				removal.set(other.submit(() -> service.remove(gm, session)));
				untilSomeoneWaitsForALock();
				assertThat(scripts.view(gm, session)).isNotNull();
			});
			removal.get().get();
		}

		assertThatExceptionOfType(NotFoundException.class)
				.isThrownBy(() -> transaction.executeWithoutResult(_ -> scripts.hold(gm, session)));
	}

	@Test
	void another_game_master_cannot_hold_a_session() {
		var session = session("Friday").id();

		assertThatExceptionOfType(NotFoundException.class)
				.isThrownBy(() -> transaction.executeWithoutResult(_ -> scripts.hold(stranger, session)));
	}

	@Test
	void a_picture_is_in_use_while_a_fight_has_it() {
		var picture = UUID.randomUUID();
		assertThat(users.inUse(List.of(picture))).isEmpty();

		var map = new BattleMap(10, 8, Ground.TILE, List.of(), List.of(), picture);
		scripts.create(gm, new Scripts.NewSession(campaign, "Friday", "", "", List.of(), List.of(draft("The vault", map))));

		assertThat(users.inUse(List.of(picture, UUID.randomUUID()))).containsExactly(picture);
		assertThat(users.inUse(List.of())).isEmpty();
	}

	@Test
	void a_scene_shows_the_picture_it_was_given_until_it_is_taken_away() throws Exception {
		var session = session("Friday", "The yard");
		var picture = brought();

		rewrite(session, pictured("The yard", picture, 1)).andExpect(status().isOk()).andExpect(jsonPath("$.pictureId").value(picture.toString()));
		send(gm, get("/api/sessions/{id}", session.id().value())).andExpect(jsonPath("$.scenes[0].pictureId").value(picture.toString()));
		assertThat(users.inUse(List.of(picture, UUID.randomUUID()))).containsExactly(picture);

		rewrite(session, pictured("The yard", null, 2)).andExpect(status().isOk()).andExpect(jsonPath("$.pictureId").isEmpty());
		assertThat(users.inUse(List.of(picture))).isEmpty();
	}

	@Test
	void whoever_only_writes_leaves_the_picture_of_a_scene_alone() throws Exception {
		var session = session("Friday", "The yard", "The dock");
		var yard = session.scenes().getFirst().id();
		var picture = brought();
		rewrite(session, pictured("The yard", picture, 1)).andExpect(status().isOk());

		scripts.rewriteScene(gm, session.id(), yard, draft("The quay"), 2);
		send(gm, put("/api/sessions/{id}", session.id().value()), HEAD.formatted("Friday", "\"%s\"".formatted(session.scenes().getLast().id()), 1)).andExpect(status().isOk());

		assertThat(scripts.view(gm, session.id()).scenes().getLast())
				.returns("The quay", SessionView.SceneView::name).returns(picture, SessionView.SceneView::pictureId);
	}

	@Test
	void words_are_kept_without_a_picture_that_the_campaign_does_not_have() throws Exception {
		var session = session("Friday", "The yard");

		rewrite(session, pictured("The quay", UUID.randomUUID(), 1)).andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("The quay")).andExpect(jsonPath("$.pictureId").isEmpty());
	}

	@Test
	void a_painter_is_told_what_visitors_see_and_nothing_else() throws Exception {
		var session = session("Friday");
		var scene = id(send(gm, post("/api/sessions/{id}/scenes", session.id().value()), atmospheric("{\"time\": \"NIGHT\", \"weather\": \"SNOW\"}", 0)));
		var place = new Place("The yard", "Docks", "interior", "night", null, "snow", List.of("Rain."));
		doReturn("Paint a yard").when(pictures).describe(gm, campaign, place);

		send(gm, get("/api/sessions/{id}/scenes/{scene}/picture/description", session.id().value(), scene))
				.andExpect(status().isOk()).andExpect(jsonPath("$.text").value("Paint a yard"));
		send(gm, get("/api/sessions/{id}/scenes/{scene}/picture/description", session.id().value(), UUID.randomUUID())).andExpect(status().isNotFound());
		send(stranger, get("/api/sessions/{id}/scenes/{scene}/picture/description", session.id().value(), scene)).andExpect(status().isNotFound());
	}

	@Test
	void a_scene_is_added_to_the_end_of_a_session() {
		var session = session("Friday", "The booth").id();

		var added = scripts.addScene(gm, session, draft("The dock"));

		assertThat(scripts.view(gm, session).scenes()).extracting(SessionView.SceneView::name).containsExactly("The booth", "The dock");
		assertThat(scripts.view(gm, session).scenes().getLast()).isEqualTo(added);
		assertThat(scripts.cards(gm, campaign)).containsExactly(new SessionCard(session, 1, "Friday", 2));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> scripts.addScene(stranger, session, draft("Mine")));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> scripts.cards(stranger, campaign));
	}

	@Test
	void all_sessions_of_a_campaign_are_read_with_their_scenes() {
		var friday = session("Friday", "The booth", "The dock");
		var saturday = session("Saturday");

		assertThat(scripts.all(gm, campaign)).containsExactly(friday, saturday);
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> scripts.all(stranger, campaign));
	}

	@Test
	void rewriting_the_head_from_another_context_leaves_the_scenes_alone() {
		var written = session("Friday", "The booth", "The dock");
		var head = new Scripts.NewSession(campaign, "Saturday", "Before", "It snows.", List.of(new Hour("22:00", "The van leaves")), null);

		var rewritten = scripts.rewrite(gm, written.id(), head, written.version());

		assertThat(rewritten.title()).isEqualTo("Saturday");
		assertThat(rewritten.scenes()).isEqualTo(written.scenes());
		assertThat(scripts.view(gm, written.id())).isEqualTo(rewritten);
		assertThatExceptionOfType(StaleVersionException.class).isThrownBy(() -> scripts.rewrite(gm, written.id(), head, written.version()));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> scripts.rewrite(stranger, written.id(), head, rewritten.version()));
	}

	@Test
	void a_scene_that_would_be_refused_is_refused_by_the_check() {
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> scripts.check(draft("The dock", new BattleMap(41, 8, Ground.TILE, List.of()))))
				.withMessageContaining("41").withMessageContaining("40");
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> scripts.check(new Scripts.NewSession(campaign, " ", "", "", List.of(), List.of())))
				.withMessageContaining("title");
	}

	@Test
	void the_check_answers_what_would_be_kept() {
		var fight = new SessionView.FightView(null, null, null, null, null, new BattleMap(10, 8, Ground.TILE, null), null, null);
		var bare = new Scripts.NewScene(" The dock ", null, Mood.STREET, null, null, null, null, List.of(ann), null, null, fight);

		var tidy = scripts.check(bare);

		assertThat(tidy).hasNoNullFieldsOrPropertiesExcept("atmosphere", "music");
		assertThat(tidy.name()).isEqualTo("The dock");
		assertThat(tidy.people()).containsExactly(ann);
		assertThat(tidy.fight()).hasNoNullFieldsOrProperties();
		assertThat(tidy.fight().map().pieces()).isEmpty();
	}

	private UUID brought() {
		var picture = UUID.randomUUID();
		doReturn(true).when(pictures).has(gm, campaign, picture);
		return picture;
	}

	private ResultActions rewrite(SessionView session, String scene) throws Exception {
		return send(gm, put("/api/sessions/{id}/scenes/{scene}", session.id().value(), session.scenes().getFirst().id()), scene);
	}

	private String pictured(String name, UUID picture, int version) {
		var id = picture == null ? "null" : "\"" + picture + "\"";
		return versioned("{\"pictureId\": %s, %s".formatted(id, scene(name).strip().substring(1)), version);
	}

	private void untilSomeoneWaitsForALock() {
		await().until(() -> jdbc.sql("SELECT count(*) FROM pg_locks WHERE NOT granted").query(Integer.class).single() > 0);
	}

	private SessionView session(String title, String... sceneNames) {
		return scripts.create(gm, new Scripts.NewSession(campaign, title, "", "", List.of(), Stream.of(sceneNames).map(this::draft).toList()));
	}

	private Scripts.NewScene draft(String name) {
		return draft(name, new BattleMap(10, 8, Ground.TILE, List.of()));
	}

	private Scripts.NewScene draft(String name, BattleMap map) {
		var fight = new SessionView.FightView("Ambush", "", "", "", List.of(), map, List.of(new Foe(bob, "Bob", 1, 1)), List.of());
		return new Scripts.NewScene(name, "", Mood.STREET, null, List.of("Rain."), List.of(), List.of(), List.of(ann, bob), List.of(secret), List.of(), fight);
	}

	private String scene(String name) {
		return """
				{"name": "%s", "place": "Docks", "mood": "INTERIOR", "readAloud": ["Rain."], "lookCloser": [{"what": "Cup", "text": "Still warm"}],
				 "notes": [{"what": "The lock", "text": "Hard"}],
				 "people": ["%s"], "secrets": ["%s"], "moments": ["A dog barks."],
				 "fight": {"name": "Ambush", "begin": "Now!", "plan": "They flank.", "twist": "Lights out.", "endings": [{"when": "They win", "text": "Silence."}],
				  "map": {"width": 10, "height": 8, "ground": "TILE", "pieces": [{"kind": "WALL", "x": 0, "y": 0, "w": 3, "h": 1}]},
				  "foes": [{"personId": "%s", "name": "Bob", "x": 2, "y": 2}], "playerSpots": [{"x": 4, "y": 5}]}}""".formatted(name, ann, secret, bob);
	}

	private String atmospheric(String atmosphere, int version) {
		return versioned("{\"atmosphere\": %s, %s".formatted(atmosphere, scene("The yard").strip().substring(1)), version);
	}

	private String musical(String music, int version) {
		return versioned("{\"music\": %s, %s".formatted(music, scene("The yard").strip().substring(1)), version);
	}

	private static String versioned(String scene, int version) {
		return "{\"version\": %d, %s".formatted(version, scene.strip().substring(1));
	}

	private void campaignHas(List<UUID> people, List<UUID> secrets) {
		var view = new WorldView(new CampaignView(campaign, GameKeys.SHADOWRUN, null, "Rain", "", "", List.of(), 1),
				people.stream().map(ScriptModuleTest::person).toList(),
				secrets.stream().map(id -> new SecretView(id, "The van is empty")).toList(), List.of());
		doReturn(view).when(worlds).view(gm, campaign);
	}

	private static PersonView person(UUID id) {
		return new PersonView(id, "Someone", "", false, "", "", "", "", "", List.of(), List.of(), "", Map.of(), List.of(), List.of(), "", null, null, 1);
	}

	private ResultActions send(GmId as, MockHttpServletRequestBuilder request) throws Exception {
		return mvc.perform(request.with(user(as.value().toString())).with(csrf()));
	}

	private ResultActions send(GmId as, MockHttpServletRequestBuilder request, String body) throws Exception {
		return send(as, request.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private static UUID id(ResultActions answer) throws Exception {
		return UUID.fromString(JsonPath.read(answer.andReturn().getResponse().getContentAsString(), "$.id"));
	}
}
