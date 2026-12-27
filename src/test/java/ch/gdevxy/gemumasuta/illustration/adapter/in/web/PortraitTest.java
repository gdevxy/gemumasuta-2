package ch.gdevxy.gemumasuta.illustration.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.illustration.IllustrationTest;
import ch.gdevxy.gemumasuta.illustration.People;
import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.illustration.application.UploadedPictures;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainters;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.PersonRemoved;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.Worlds;
import com.jayway.jsonpath.JsonPath;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.modulith.test.Scenario;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@IllustrationTest
class PortraitTest {

	private static final byte[] IMAGE = {1, 2, 3};

	@Autowired
	MockMvc http;
	@Value("${gemumasuta.illustration.storage.directory}")
	Path directory;
	@Autowired
	Gallery gallery;
	@MockitoSpyBean
	PictureEditor editor;
	@MockitoBean
	Worlds worlds;
	@MockitoBean
	Rulesets rulesets;
	@MockitoBean
	PortraitPainters painters;

	private final PortraitPainter painter = mock();
	private final PortraitPainter other = mock();
	private GmId gm;
	private CampaignId campaign;
	private PersonView person;

	@BeforeEach
	void aWorldWithOnePerson() {
		gm = new GmId(UUID.randomUUID());
		campaign = CampaignId.random();
		person = People.foreman(null);
		when(rulesets.get(GameKey.SHADOWRUN)).thenReturn(People.SHADOWRUN);
		reset(painter, other);
		when(painters.of(any(), any())).thenReturn(Optional.empty());
		doReturn(Optional.of(painter)).when(painters).of(gm, null);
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
	void without_a_key_the_gm_learns_both_ways() throws Exception {
		doReturn(Optional.empty()).when(painters).of(gm, null);

		for (int asked = 0; asked < 4; asked++) {
			paint().andExpect(status().isServiceUnavailable())
					.andExpect(jsonPath("$.detail").value("Add a key in your profile to have portraits painted, or upload a picture you already have."));
		}
	}

	@Test
	void a_portrait_can_be_painted_with_the_other_key() throws Exception {
		doReturn(Optional.of(other)).when(painters).of(gm, AiProvider.OPENAI);
		when(other.paint(any())).thenReturn(new Painting(IMAGE, ImageFormat.WEBP));

		as(gm, post(portrait()).param("with", "OPENAI")).andExpect(status().isOk());

		see(person.portraitId()).andExpect(content().contentType("image/webp"));
		verify(painter, never()).paint(any());
		verify(other).close();
	}

	@Test
	void a_key_that_is_not_there_paints_nothing() throws Exception {
		as(gm, post(portrait()).param("with", "OPENAI")).andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.detail").value("There is no key for OpenAI yet. Add one in your profile."));
		as(gm, post(portrait()).param("with", "SOMEBODY")).andExpect(status().isBadRequest());

		verify(painter, never()).paint(any());
		assertThat(person.portraitId()).isNull();
	}

	@Test
	void a_refused_key_does_not_count_for_the_day() throws Exception {
		doThrow(PaintingFailedException.keyRefused(AiProvider.GEMINI, null)).when(painter).paint(any());

		for (int refused = 0; refused < 4; refused++) {
			paint().andExpect(status().isServiceUnavailable())
					.andExpect(jsonPath("$.detail").value("Gemini no longer accepts your key. Replace it in your profile."));
		}
		verify(painter, times(4)).paint(any());
		verify(painter, times(4)).close();
	}

	@Test
	void a_painter_is_sent_home_when_the_day_is_used_up() throws Exception {
		for (int painted = 0; painted < 3; painted++) {
			paint().andExpect(status().isOk());
		}
		paint().andExpect(status().isTooManyRequests());

		verify(painter, times(3)).paint(any());
		verify(painter, times(4)).close();
	}

	@Test
	void an_uploaded_picture_becomes_the_portrait() throws Exception {
		upload(gm, png(40, 60)).andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(person.id().toString()))
				.andExpect(jsonPath("$.portraitId").value(person.portraitId().toString()));

		var shown = ImageIO.read(new ByteArrayInputStream(shown(person.portraitId())));
		assertThat(List.of(shown.getWidth(), shown.getHeight())).containsExactly(40, 60);
		assertThat(new Color(shown.getRGB(20, 5)).getRed()).isGreaterThan(200);
		assertThat(new Color(shown.getRGB(20, 55)).getBlue()).isGreaterThan(200);
	}

	@Test
	void it_replaces_a_painted_one_like_a_new_painting_would() throws Exception {
		paint();
		var painted = person.portraitId();

		upload(gm, png(4, 6)).andExpect(status().isOk());

		assertThat(person.portraitId()).isNotEqualTo(painted);
		see(painted).andExpect(status().isOk());
		gallery.clearReplaced(Instant.now().plus(Duration.ofHours(25)));
		see(painted).andExpect(status().isNotFound());
		see(person.portraitId()).andExpect(status().isOk());
	}

	@Test
	void it_is_redrawn_so_nothing_hidden_stays_in_the_file() throws Exception {
		var picture = new ByteArrayOutputStream();
		picture.write(png(40, 60));
		picture.write("taken at home".getBytes(StandardCharsets.UTF_8));

		upload(gm, picture.toByteArray()).andExpect(status().isOk());

		assertThat(new String(shown(person.portraitId()), StandardCharsets.ISO_8859_1)).doesNotContain("taken at home");
		see(person.portraitId()).andExpect(content().contentType(MediaType.IMAGE_JPEG));
	}

	@Test
	void no_transaction_is_open_while_a_picture_is_redrawn() throws Exception {
		doAnswer(call -> {
			assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
			return call.callRealMethod();
		}).when(editor).redraw(any());

		upload(gm, png(4, 6)).andExpect(status().isOk());

		verify(editor).redraw(any());
	}

	@Test
	void what_is_no_picture_is_refused() throws Exception {
		for (var content : List.of("<svg/>".getBytes(StandardCharsets.UTF_8), Arrays.copyOf(png(400, 400), 60), new byte[0])) {
			upload(gm, content).andExpect(status().isUnprocessableContent())
					.andExpect(jsonPath("$.detail").value("This picture cannot be opened. Use a JPEG or a PNG."));
		}
		assertThat(person.portraitId()).isNull();
	}

	@Test
	void a_picture_over_8_mb_is_refused() throws Exception {
		upload(gm, new byte[UploadedPictures.LARGEST + 1]).andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value("This picture is too large. Use one of at most 8 MB."));
	}

	@Test
	void uploading_needs_no_key_and_does_not_count_for_the_day() throws Exception {
		for (int uploaded = 0; uploaded < 4; uploaded++) {
			upload(gm, png(4, 6)).andExpect(status().isOk());
		}
		verify(painters, never()).of(any(), any());

		paint().andExpect(status().isOk());
	}

	@Test
	void another_gm_can_neither_upload_nor_read_the_description() throws Exception {
		var stranger = new GmId(UUID.randomUUID());

		upload(stranger, png(4, 6)).andExpect(status().isNotFound());
		as(stranger, get(portrait() + "/description")).andExpect(status().isNotFound());

		assertThat(person.portraitId()).isNull();
		verify(editor, never()).redraw(any());
	}

	@Test
	void an_unknown_person_gets_neither_picture_nor_description() throws Exception {
		var unknown = "/api/campaigns/" + campaign.value() + "/people/" + UUID.randomUUID() + "/portrait";

		as(gm, put(unknown).contentType(MediaType.IMAGE_PNG).content(png(4, 6))).andExpect(status().isNotFound());
		as(gm, get(unknown + "/description")).andExpect(status().isNotFound());

		verify(editor, never()).redraw(any());
	}

	@Test
	void a_person_removed_while_the_picture_arrives_leaves_none_behind() throws Exception {
		var before = countFiles();
		doThrow(new NotFoundException("Person")).when(worlds).givePortrait(any(), any(), any(), any());

		upload(gm, png(4, 6)).andExpect(status().isNotFound());

		assertThat(countFiles()).isEqualTo(before);
	}

	@Test
	void the_description_is_what_the_painter_gets() throws Exception {
		var text = description();

		paint();

		verify(painter).paint(text);
	}

	@Test
	void the_description_leaves_out_name_and_secrets() throws Exception {
		assertThat(description()).contains("reading glasses")
				.doesNotContain(person.name(), person.wants(), person.fears(), person.never());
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

	private ResultActions upload(GmId who, byte[] picture) throws Exception {
		return as(who, put(portrait()).contentType(MediaType.IMAGE_PNG).content(picture));
	}

	private String description() throws Exception {
		var answer = as(gm, get(portrait() + "/description")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
		return JsonPath.read(answer, "$.text");
	}

	private byte[] shown(UUID picture) throws Exception {
		return see(picture).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
	}

	/** Red above, blue below. */
	private static byte[] png(int width, int height) throws IOException {
		var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
		var brush = image.createGraphics();
		brush.setColor(Color.RED);
		brush.fillRect(0, 0, width, height / 2);
		brush.setColor(Color.BLUE);
		brush.fillRect(0, height / 2, width, height - height / 2);
		brush.dispose();
		var content = new ByteArrayOutputStream();
		ImageIO.write(image, "png", content);
		return content.toByteArray();
	}

	private String portrait() {
		return "/api/campaigns/" + campaign.value() + "/people/" + person.id() + "/portrait";
	}

	private ResultActions see(UUID picture) throws Exception {
		return http.perform(get("/api/pictures/" + picture));
	}

	private Path fileOf(UUID picture) {
		return directory.resolve(picture.toString());
	}

	private long countFiles() throws Exception {
		Files.createDirectories(directory);
		try (var files = Files.list(directory)) {
			return files.count();
		}
	}

	private PersonView withPortrait(UUID picture) {
		return new PersonView(person.id(), person.name(), person.role(), person.group(), person.wants(), person.fears(),
				person.look(), person.voice(), person.hello(), person.ask(), person.push(), person.never(), person.sheet(),
				person.skills(), person.attacks(), person.gear(), picture, person.version() + 1);
	}
}
