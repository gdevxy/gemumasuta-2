package ch.gdevxy.gemumasuta.samples;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@ApplicationModuleTest(extraIncludes = "shared")
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@ActiveProfiles("test")
class SamplesTest {

	private final GmId gm = new GmId(UUID.randomUUID());
	private final CampaignId campaign = CampaignId.random();
	private final SessionId session = SessionId.random();

	@Autowired
	private MockMvc mvc;

	@MockitoBean
	private Worlds worlds;

	@MockitoBean
	private Scripts scripts;

	@MockitoBean
	private Rulesets rulesets;

	@BeforeEach
	void a_world_and_a_script_accept_the_copy() {
		when(worlds.create(any(), any())).thenReturn(campaign);
		when(scripts.create(any(), any())).thenReturn(
				new SessionView(session, campaign, 1, "", "", "", List.of(), List.of(), 0));
	}

	@Test
	void the_shelf_shows_a_story_for_every_game() throws Exception {
		mvc.perform(get("/api/samples").with(user(gm.value().toString())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(4))
				.andExpect(jsonPath("$[0].key").value("berth-nine"))
				.andExpect(jsonPath("$[0].game").value("shadowrun-6e"))
				.andExpect(jsonPath("$[0].title").value("Berth Nine"))
				.andExpect(jsonPath("$[0].line").isNotEmpty())
				.andExpect(jsonPath("$[*].language", everyItem(is("en"))))
				.andExpect(jsonPath("$[1].key").value("missing-minute"))
				.andExpect(jsonPath("$[1].game").value("paranoia-perfect"))
				.andExpect(jsonPath("$[2].game").value("draw-steel"))
				.andExpect(jsonPath("$[3].game").value("fifth-edition"));
	}

	@ParameterizedTest
	@ValueSource(strings = {"berth-nine", "missing-minute", "nine-saints", "the-night-mill"})
	void opening_a_story_gives_the_gm_a_whole_evening(String key) throws Exception {
		open(key).andExpect(status().isOk())
				.andExpect(jsonPath("$.campaignId").value(campaign.value().toString()))
				.andExpect(jsonPath("$.sessionId").value(session.value().toString()));

		var world = ArgumentCaptor.forClass(NewWorld.class);
		var script = ArgumentCaptor.forClass(NewSession.class);
		verify(worlds).create(eq(gm), world.capture());
		verify(scripts).create(eq(gm), script.capture());
		assertThat(script.getValue().campaign()).isEqualTo(campaign);
		assertThat(script.getValue().scenes()).hasSizeBetween(5, 6).filteredOn(scene -> scene.fight() != null).hasSize(2);
		assertThat(world.getValue().secrets()).hasSize(5);
		assertThat(world.getValue().people()).hasSizeBetween(7, 8).extracting(NewPerson::id).doesNotHaveDuplicates()
				.containsAll(script.getValue().scenes().stream().flatMap(scene -> scene.people().stream()).toList());
	}

	@Test
	void opening_a_story_twice_makes_two_independent_copies() throws Exception {
		open("berth-nine");
		open("berth-nine");

		var world = ArgumentCaptor.forClass(NewWorld.class);
		verify(worlds, times(2)).create(eq(gm), world.capture());
		var copies = world.getAllValues();
		assertThat(copies.getFirst().people()).extracting(NewPerson::id)
				.doesNotContainAnyElementsOf(copies.getLast().people().stream().map(NewPerson::id).toList());
	}

	@Test
	void the_world_and_the_script_are_written_in_one_transaction() throws Exception {
		when(worlds.create(any(), any())).thenAnswer(_ -> {
			TransactionSynchronizationManager.bindResource("written with", TransactionSynchronizationManager.getCurrentTransactionName());
			return campaign;
		});
		when(scripts.create(any(), any())).thenAnswer(_ -> {
			assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isTrue();
			assertThat(TransactionSynchronizationManager.unbindResource("written with"))
					.isNotNull().isEqualTo(TransactionSynchronizationManager.getCurrentTransactionName());
			return new SessionView(session, campaign, 1, "", "", "", List.of(), List.of(), 0);
		});

		open("missing-minute").andExpect(status().isOk());
	}

	@Test
	void an_unknown_story_is_not_found_and_writes_nothing() throws Exception {
		open("lost").andExpect(status().isNotFound());

		verify(worlds, never()).create(any(), any());
	}

	private ResultActions open(String key) throws Exception {
		return mvc.perform(post("/api/samples/" + key).with(user(gm.value().toString())).with(csrf()));
	}
}
