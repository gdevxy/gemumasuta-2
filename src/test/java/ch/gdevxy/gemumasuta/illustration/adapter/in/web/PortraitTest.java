package ch.gdevxy.gemumasuta.illustration.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.doAnswer;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.illustration.IllustrationTest;
import ch.gdevxy.gemumasuta.illustration.People;
import ch.gdevxy.gemumasuta.illustration.application.IllustrationSettings;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.modulith.test.Scenario;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@IllustrationTest
class PortraitTest {

	private static final byte[] IMAGE = {1, 2, 3};

	@Autowired
	MockMvc http;
	@Autowired
	IllustrationSettings settings;
	@MockitoBean
	Worlds worlds;
	@MockitoBean
	Rulesets rulesets;
	@MockitoBean
	PortraitPainter painter;

	private GmId gm;
	private CampaignId campaign;
	private PersonView person;

	@BeforeEach
	void aWorldWithOnePerson() {
		gm = new GmId(UUID.randomUUID());
		campaign = CampaignId.random();
		person = People.foreman(null);
		when(rulesets.get(GameKey.SHADOWRUN)).thenReturn(People.SHADOWRUN);
		when(painter.isAvailable()).thenReturn(true);
		when(painter.paint(any())).thenReturn(new Painting(IMAGE, ImageFormat.PNG));
		when(worlds.view(any(), any())).thenThrow(new NotFoundException("Campaign"));
		doAnswer(call -> People.worldOf(campaign, person)).when(worlds).view(gm, campaign);
		doAnswer(call -> person = withPortrait(call.getArgument(3))).when(worlds).givePortrait(any(), any(), any(), any());
	}

	@Test
	void a_painted_portrait_belongs_to_the_person_and_anyone_with_its_id_can_see_it() throws Exception {
		paint().andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(person.id().toString()))
				.andExpect(jsonPath("$.role").value(person.role()))
				.andExpect(jsonPath("$.portraitId").value(person.portraitId().toString()));

		verify(painter).paint(contains("reading glasses"));
		http.perform(get("/api/pictures/" + person.portraitId()))
				.andExpect(status().isOk())
				.andExpect(content().contentType("image/png"))
				.andExpect(content().bytes(IMAGE))
				.andExpect(header().string("Cache-Control", "max-age=31536000, public, immutable"))
				.andExpect(header().string("X-Content-Type-Options", "nosniff"));
	}

	@Test
	void no_transaction_is_open_while_the_painter_works() throws Exception {
		doAnswer(call -> {
			assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
			return new Painting(IMAGE, ImageFormat.PNG);
		}).when(painter).paint(any());

		paint().andExpect(status().isOk());
	}

	@Test
	void a_new_portrait_replaces_the_old_file() throws Exception {
		paint();
		var old = person.portraitId();
		paint().andExpect(status().isOk());

		assertThat(person.portraitId()).isNotEqualTo(old);
		assertThat(fileOf(old)).doesNotExist();
		assertThat(fileOf(person.portraitId())).exists();
		http.perform(get("/api/pictures/" + old)).andExpect(status().isNotFound());
	}

	@Test
	void a_removed_portrait_leaves_neither_id_nor_file() throws Exception {
		paint();
		var old = person.portraitId();

		as(gm, delete(portrait())).andExpect(status().isOk()).andExpect(jsonPath("$.portraitId").isEmpty());

		assertThat(fileOf(old)).doesNotExist();
	}

	@Test
	void another_gm_can_neither_paint_nor_remove() throws Exception {
		paint();
		var stranger = new GmId(UUID.randomUUID());

		as(stranger, post(portrait())).andExpect(status().isNotFound());
		as(stranger, delete(portrait())).andExpect(status().isNotFound());

		assertThat(fileOf(person.portraitId())).exists();
	}

	@Test
	void painting_needs_a_signed_in_gm() throws Exception {
		http.perform(post(portrait()).with(csrf())).andExpect(status().isUnauthorized());
	}

	@Test
	void an_unknown_person_is_not_painted() throws Exception {
		as(gm, post("/api/campaigns/{campaign}/people/{person}/portrait", campaign.value(), UUID.randomUUID()))
				.andExpect(status().isNotFound());

		verify(painter, never()).paint(any());
	}

	@Test
	void the_daily_limit_counts_only_paintings_that_came() throws Exception {
		doThrow(PaintingFailedException.noAnswer(null)).when(painter).paint(any());
		paint().andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.detail").value("The painter did not answer. Try again in a moment."));
		doAnswer(call -> new Painting(IMAGE, ImageFormat.PNG)).when(painter).paint(any());

		paint().andExpect(status().isOk());
		paint().andExpect(status().isOk());
		paint().andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.detail").value("All 2 portraits for today are painted. You can paint more tomorrow."));
	}

	@Test
	void without_a_key_the_gm_is_told_so() throws Exception {
		when(painter.isAvailable()).thenReturn(false);

		paint().andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.detail").value(containsString("no key for the painter")));
	}

	@Test
	void a_person_removed_while_being_painted_leaves_no_picture_behind() throws Exception {
		var before = countFiles();
		doThrow(new NotFoundException("Person")).when(worlds).givePortrait(any(), any(), any(), any());

		paint().andExpect(status().isNotFound());

		assertThat(countFiles()).isEqualTo(before);
	}

	@Test
	void removing_a_campaign_removes_its_pictures_even_when_told_twice(Scenario scenario) throws Exception {
		paint();
		var file = fileOf(person.portraitId());

		scenario.publish(new CampaignRemoved(campaign))
				.andWaitForStateChange(() -> Files.exists(file), exists -> !exists)
				.andVerify(exists -> assertThat(exists).isFalse());
		scenario.publish(new CampaignRemoved(campaign))
				.andWaitForStateChange(() -> Files.exists(file), exists -> !exists)
				.andVerify(exists -> assertThat(exists).isFalse());

		http.perform(get("/api/pictures/" + person.portraitId())).andExpect(status().isNotFound());
	}

	@Test
	void a_path_is_not_a_picture() throws Exception {
		http.perform(get("/api/pictures/{id}", "..%2Fapplication.yml")).andExpect(status().is4xxClientError());
		http.perform(get("/api/pictures/{id}", "application.yml")).andExpect(status().isBadRequest());
	}

	private ResultActions paint() throws Exception {
		return as(gm, post(portrait()));
	}

	private ResultActions as(GmId who, MockHttpServletRequestBuilder request) throws Exception {
		return http.perform(request.with(user(who.value().toString())).with(csrf()));
	}

	private String portrait() {
		return "/api/campaigns/" + campaign.value() + "/people/" + person.id() + "/portrait";
	}

	private Path fileOf(UUID picture) {
		return settings.directory().resolve(picture.toString());
	}

	private long countFiles() throws Exception {
		Files.createDirectories(settings.directory());
		try (var files = Files.list(settings.directory())) {
			return files.count();
		}
	}

	private PersonView withPortrait(UUID picture) {
		return new PersonView(person.id(), person.name(), person.role(), person.group(), person.wants(), person.fears(),
				person.look(), person.voice(), person.hello(), person.ask(), person.push(), person.never(), person.sheet(),
				person.attacks(), person.gear(), picture, person.version() + 1);
	}
}
