package ch.gdevxy.gemumasuta.illustration.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.illustration.IllustrationTest;
import ch.gdevxy.gemumasuta.illustration.People;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainters;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;

@IllustrationTest
@TestInstance(TestInstance.Lifecycle.PER_METHOD)
class PictureRoomTest {

	private static final long MB = 1024 * 1024;
	private static final long ROOM = 2048 * MB;

	@Autowired
	MockMvc http;
	@Autowired
	JdbcClient jdbc;
	@Autowired
	Pictures pictures;
	@Autowired
	TransactionTemplate transaction;
	@MockitoBean
	Worlds worlds;
	@MockitoBean
	Rulesets rulesets;
	@MockitoBean
	PortraitPainters painters;

	private final GmId gm = new GmId(UUID.randomUUID());
	private final CampaignId campaign = CampaignId.random();
	private final PersonView person = People.foreman(null);
	private final PortraitPainter painter = mock();

	@BeforeEach
	void a_story_with_one_person_and_somebody_who_paints() {
		when(rulesets.get(GameKeys.SHADOWRUN)).thenReturn(People.SHADOWRUN);
		doReturn(People.worldOf(campaign, person)).when(worlds).view(gm, campaign);
		when(worlds.givePortrait(any(), any(), any(), any())).thenReturn(Optional.empty());
		when(painters.of(any())).thenReturn(Optional.of(painter));
		when(painter.paint(any())).thenReturn(new Painting(new byte[] {1, 2, 3}, ImageFormat.PNG));
	}

	@Test
	void portraits_and_places_share_the_room_and_what_does_not_fit_is_refused() throws Exception {
		stored(gm, person.id(), 1000 * MB);
		stored(gm, null, ROOM - 1000 * MB - 5);

		assertRefused(place(), 0);
		assertRefused(portrait(), 0);
		assertThat(count()).isEqualTo(2);
	}

	@Test
	void the_refusal_says_how_much_is_left() throws Exception {
		stored(gm, null, ROOM - 7 * MB);

		assertRefused(paint(), 7);
	}

	@Test
	void a_picture_counts_with_the_bytes_that_are_stored_and_may_fill_the_room_exactly() throws Exception {
		place().andExpect(status().isOk());
		stored(gm, null, ROOM - 2 * used());

		place().andExpect(status().isOk());

		assertThat(used()).isEqualTo(ROOM);
		assertRefused(place(), 0);
	}

	@Test
	void pictures_from_before_and_those_of_others_take_no_room() throws Exception {
		stored(gm, null, null);
		stored(new GmId(UUID.randomUUID()), null, ROOM);

		place().andExpect(status().isOk());
		portrait().andExpect(status().isOk());
	}

	@Test
	void nothing_is_painted_once_the_room_is_used_up() throws Exception {
		stored(gm, null, ROOM);

		assertRefused(paint(), 0);

		verify(painters, never()).of(any());
		assertThat(jdbc.sql("SELECT count(*) FROM illustration.painting_allowance WHERE owner_id = :gm").param("gm", gm.value()).query(Integer.class).single()).isZero();
	}

	@Test
	void nothing_is_painted_when_a_large_portrait_might_not_fit() throws Exception {
		stored(gm, null, ROOM - 11 * MB);

		assertRefused(paint(), 11);

		verify(painters, never()).of(any());
	}

	@Test
	void uploads_at_the_same_moment_do_not_get_past_the_limit_together() throws Exception {
		try (var browser = Executors.newVirtualThreadPerTaskExecutor()) {
			Future<ResultActions> second = transaction.execute(_ -> {
				pictures.reserve(gm);
				var arriving = browser.submit(this::place);
				await().atMost(30, TimeUnit.SECONDS).until(this::somebodyWaitsForALock);
				stored(gm, null, ROOM);
				return arriving;
			});

			assertRefused(second.get(30, TimeUnit.SECONDS), 0);
		}
	}

	private long used() {
		return jdbc.sql("SELECT sum(size) FROM illustration.picture WHERE owner_id = :gm").param("gm", gm.value()).query(Long.class).single();
	}

	private boolean somebodyWaitsForALock() {
		return jdbc.sql("SELECT count(*) FROM pg_locks WHERE NOT granted").query(Integer.class).single() > 0;
	}

	private void stored(GmId owner, UUID of, Long size) {
		jdbc.sql("INSERT INTO illustration.picture (id, campaign_id, person_id, owner_id, media_type, size) VALUES (:id, :campaign, :person, :owner, 'image/jpeg', :size)")
				.param("id", UUID.randomUUID()).param("campaign", campaign.value()).param("person", of).param("owner", owner.value()).param("size", size).update();
	}

	private int count() {
		return jdbc.sql("SELECT count(*) FROM illustration.picture WHERE owner_id = :gm").param("gm", gm.value()).query(Integer.class).single();
	}

	private static void assertRefused(ResultActions result, int left) throws Exception {
		result.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value("There is not enough room for this picture. You have %d MB left of 2 GB.".formatted(left)));
	}

	private ResultActions place() throws Exception {
		return send(post("/api/campaigns/" + campaign.value() + "/pictures").contentType(MediaType.IMAGE_JPEG).content(picture()));
	}

	private ResultActions portrait() throws Exception {
		return send(put(ofPerson()).contentType(MediaType.IMAGE_JPEG).content(picture()));
	}

	private ResultActions paint() throws Exception {
		return send(post(ofPerson()));
	}

	private String ofPerson() {
		return "/api/campaigns/" + campaign.value() + "/people/" + person.id() + "/portrait";
	}

	private ResultActions send(MockHttpServletRequestBuilder request) throws Exception {
		return http.perform(request.with(user(gm.value().toString())).with(csrf()));
	}

	private static byte[] picture() throws IOException {
		var content = new ByteArrayOutputStream();
		ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), "jpg", content);
		return content.toByteArray();
	}
}
