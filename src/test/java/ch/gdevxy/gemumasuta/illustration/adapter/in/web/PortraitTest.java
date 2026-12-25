package ch.gdevxy.gemumasuta.illustration.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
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
import ch.gdevxy.gemumasuta.illustration.application.Gallery;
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
import ch.gdevxy.gemumasuta.world.PersonRemoved;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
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
	@Autowired
	Gallery gallery;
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
		when(worlds.givePortrait(any(), any(), any(), any())).thenThrow(new NotFoundException("Campaign"));
		doAnswer(call -> People.worldOf(campaign, person)).when(worlds).view(gm, campaign);
		doAnswer(call -> {
			var previous = Optional.ofNullable(person.portraitId());
			person = withPortrait(call.getArgument(3));
			return previous;
		}).when(worlds).givePortrait(eq(gm), eq(campaign), any(), any());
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
	void a_replaced_portrait_stays_for_a_day_because_a_battle_may_still_show_it() throws Exception {
		paint();
		var old = person.portraitId();
		paint().andExpect(status().isOk());
		assertThat(person.portraitId()).isNotEqualTo(old);

		gallery.clearReplaced(Instant.now().plus(Duration.ofHours(23)));
		see(old).andExpect(status().isOk());

		gallery.clearReplaced(Instant.now().plus(Duration.ofHours(25)));
		see(old).andExpect(status().isNotFound());
		assertThat(fileOf(old)).doesNotExist();
		see(person.portraitId()).andExpect(status().isOk());
	}

	@Test
	void removing_a_portrait_deletes_it_and_the_ones_it_replaced_at_once() throws Exception {
		paint();
		var replaced = person.portraitId();
		paint();
		var current = person.portraitId();

		as(gm, delete(portrait())).andExpect(status().isOk()).andExpect(jsonPath("$.portraitId").isEmpty());

		assertThat(fileOf(replaced)).doesNotExist();
		assertThat(fileOf(current)).doesNotExist();
	}

	@Test
	void removing_a_person_deletes_all_their_pictures_and_nobody_elses(Scenario scenario) throws Exception {
		var other = person;
		paint();
		var kept = person.portraitId();
		person = People.foreman(null);
		paint();
		var replaced = fileOf(person.portraitId());
		paint();
		var current = fileOf(person.portraitId());
		assertThat(person.id()).isNotEqualTo(other.id());

		scenario.publish(new PersonRemoved(campaign, person.id()))
				.andWaitForStateChange(() -> Files.exists(current) || Files.exists(replaced), exist -> !exist)
				.andVerify(exist -> assertThat(exist).isFalse());

		see(kept).andExpect(status().isOk());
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
	void a_refused_painting_does_not_count_for_the_day() throws Exception {
		doThrow(PaintingFailedException.refused(null)).when(painter).paint(any());
		paint().andExpect(status().isServiceUnavailable());
		doAnswer(call -> new Painting(IMAGE, ImageFormat.PNG)).when(painter).paint(any());

		for (int painted = 0; painted < 3; painted++) {
			paint().andExpect(status().isOk());
		}
		paint().andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.detail").value("All 3 portraits for today are painted. You can paint more tomorrow."));
	}

	@Test
	void a_painting_the_provider_may_have_worked_on_counts_even_when_it_never_came() throws Exception {
		doThrow(PaintingFailedException.noAnswer(null)).when(painter).paint(any());

		for (int failed = 0; failed < 3; failed++) {
			paint().andExpect(status().isServiceUnavailable())
					.andExpect(jsonPath("$.detail").value("The painter did not answer. Try again in a moment."));
		}
		paint().andExpect(status().isTooManyRequests());
	}

	@Test
	void a_gm_has_at_most_two_paintings_at_once() throws Exception {
		var started = new CountDownLatch(2);
		var finish = new CountDownLatch(1);
		doAnswer(call -> {
			started.countDown();
			finish.await();
			return new Painting(IMAGE, ImageFormat.PNG);
		}).when(painter).paint(any());

		try (var browser = Executors.newVirtualThreadPerTaskExecutor()) {
			var first = browser.submit(this::paint);
			var second = browser.submit(this::paint);
			assertThat(started.await(10, TimeUnit.SECONDS)).isTrue();

			paint().andExpect(status().isTooManyRequests())
					.andExpect(jsonPath("$.detail").value("Two portraits are already being painted. Wait until one is ready."));

			finish.countDown();
			first.get().andExpect(status().isOk());
			second.get().andExpect(status().isOk());
		}
		paint().andExpect(status().isOk());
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

	private ResultActions see(UUID picture) throws Exception {
		return http.perform(get("/api/pictures/" + picture));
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
				person.skills(), person.attacks(), person.gear(), picture, person.version() + 1);
	}
}
