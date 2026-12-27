package ch.gdevxy.gemumasuta.illustration.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.illustration.IllustrationTest;
import ch.gdevxy.gemumasuta.illustration.MapPictures;
import ch.gdevxy.gemumasuta.illustration.MapPictures.Area;
import ch.gdevxy.gemumasuta.illustration.People;
import ch.gdevxy.gemumasuta.illustration.PictureUsers;
import ch.gdevxy.gemumasuta.illustration.application.Gallery;
import ch.gdevxy.gemumasuta.illustration.application.UploadedPictures;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainters;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.json.JsonMapper;

@IllustrationTest
class PlacePictureTest {

	@Autowired
	MockMvc http;
	@Autowired
	MapPictures pictures;
	@Autowired
	Gallery gallery;
	@MockitoBean
	PictureUsers users;
	@MockitoBean
	Worlds worlds;
	@MockitoBean
	Rulesets rulesets;
	@MockitoBean
	PortraitPainters painters;

	private final GmId gm = new GmId(UUID.randomUUID());
	private final CampaignId campaign = CampaignId.random();

	@BeforeEach
	void aCampaign() {
		when(worlds.view(any(), any())).thenThrow(new NotFoundException("Campaign"));
		doReturn(People.worldOf(campaign, People.foreman(null))).when(worlds).view(gm, campaign);
	}

	@Test
	void a_game_master_brings_a_picture() throws Exception {
		var shown = http.perform(get("/api/pictures/" + uploaded(white(40, 20)))).andExpect(status().isOk()).andExpect(content().contentType(MediaType.IMAGE_JPEG))
				.andReturn().getResponse().getContentAsByteArray();

		var picture = ImageIO.read(new ByteArrayInputStream(shown));
		assertThat(List.of(picture.getWidth(), picture.getHeight())).containsExactly(40, 20);
		assertThat(new Color(picture.getRGB(20, 10)).getRed()).isGreaterThan(245);
	}

	@Test
	void nothing_is_left_of_a_dark_area() throws Exception {
		var dark = ImageIO.read(new ByteArrayInputStream(pictures.darkened(gm, uploaded(white(80, 40)), List.of(new Area(0.5, 0, 0.5, 1)))));

		assertThat(new Color(dark.getRGB(60, 20)).getRed()).isLessThan(10);
		assertThat(new Color(dark.getRGB(10, 20)).getRed()).isGreaterThan(245);
	}

	@Test
	void other_files_and_enormous_pictures_are_refused() throws Exception {
		upload(gm, "<svg/>".getBytes()).andExpect(status().isUnprocessableContent());
		upload(gm, new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0}).andExpect(status().isUnprocessableContent());
		upload(gm, white(4001, 4000)).andExpect(status().isUnprocessableContent());
		upload(gm, new byte[UploadedPictures.LARGEST + 1]).andExpect(status().isUnprocessableContent());
	}

	@Test
	void a_damaged_picture_is_refused() throws Exception {
		upload(gm, Arrays.copyOf(white(400, 400), 120)).andExpect(status().isUnprocessableContent());
	}

	@Test
	void a_picture_only_lies_under_the_maps_of_its_owner() throws Exception {
		var picture = uploaded(white(4, 4));

		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> pictures.darkened(new GmId(UUID.randomUUID()), picture, List.of()));
	}

	@Test
	void pictures_nobody_uses_are_removed_after_a_day() throws Exception {
		var used = uploaded(white(4, 4));
		var unused = uploaded(white(4, 4));
		when(users.inUse(any())).thenReturn(Set.of(used));

		gallery.clearUnusedPlaces(Instant.now().plus(Duration.ofHours(23)));
		http.perform(get("/api/pictures/" + unused)).andExpect(status().isOk());

		gallery.clearUnusedPlaces(Instant.now().plus(Duration.ofHours(25)));
		http.perform(get("/api/pictures/" + unused)).andExpect(status().isNotFound());
		http.perform(get("/api/pictures/" + used)).andExpect(status().isOk());
	}

	@Test
	void strangers_bring_nothing_into_the_campaign() throws Exception {
		upload(new GmId(UUID.randomUUID()), white(4, 4)).andExpect(status().isNotFound());
	}

	private UUID uploaded(byte[] picture) throws Exception {
		var answer = upload(gm, picture).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		return UUID.fromString(JsonMapper.builder().build().readTree(answer).get("id").asString());
	}

	private ResultActions upload(GmId who, byte[] picture) throws Exception {
		return http.perform(post("/api/campaigns/" + campaign.value() + "/pictures").contentType(MediaType.IMAGE_PNG).content(picture)
				.with(user(who.value().toString())).with(csrf()));
	}

	private static byte[] white(int width, int height) throws IOException {
		var image = new BufferedImage(width, height, BufferedImage.TYPE_BYTE_GRAY);
		var brush = image.createGraphics();
		brush.setColor(Color.WHITE);
		brush.fillRect(0, 0, width, height);
		brush.dispose();
		var content = new ByteArrayOutputStream();
		ImageIO.write(image, "png", content);
		return content.toByteArray();
	}
}
