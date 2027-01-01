package ch.gdevxy.gemumasuta.illustration.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.illustration.People;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionOperations;

class PortraitsTest {

	private static final int MOST = 500;
	private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n'};

	private final GmId gm = new GmId(UUID.randomUUID());
	private final CampaignId campaign = CampaignId.random();
	private final PersonView person = People.foreman(null);
	private final Worlds worlds = mock();
	private final Pictures pictures = mock();
	private final PictureEditor editor = mock();
	private final Gallery gallery = new Gallery(pictures, mock(PictureFiles.class), List.of(), TransactionOperations.withoutTransaction());
	private final Portraits portraits = new Portraits(worlds, mock(Rulesets.class), mock(Studio.class), new UploadedPictures(editor), gallery,
			new PortraitWall(gallery, worlds));

	@BeforeEach
	void a_story_with_one_person() {
		when(worlds.view(gm, campaign)).thenReturn(People.worldOf(campaign, person));
		when(worlds.givePortrait(any(), any(), any(), any())).thenReturn(Optional.empty());
		when(pictures.isStillThere(any())).thenReturn(true);
		when(editor.redraw(any())).thenReturn(Optional.of(new byte[] {1}));
	}

	@Test
	void a_story_with_very_many_pictures_of_people_takes_no_more() {
		when(pictures.ofCampaign(campaign)).thenReturn(ofPeople(MOST));

		assertThatThrownBy(() -> portraits.upload(gm, campaign, person.id(), PNG)).isInstanceOf(InvalidInputException.class)
				.hasMessage("This story already has 500 pictures of people. Remove some, or try again tomorrow.");

		verify(editor, never()).redraw(any());
		verify(pictures, never()).add(any(), anyLong());
	}

	@Test
	void pictures_of_places_do_not_count_as_pictures_of_people() {
		when(pictures.ofCampaign(campaign)).thenReturn(Stream.concat(ofPeople(MOST - 1).stream(), Stream.of(picture(null))).toList());

		assertThat(portraits.upload(gm, campaign, person.id(), PNG)).isEqualTo(person);

		verify(pictures).add(any(), anyLong());
	}

	private List<Picture> ofPeople(int count) {
		return IntStream.range(0, count).mapToObj(_ -> picture(UUID.randomUUID())).toList();
	}

	private Picture picture(UUID of) {
		return new Picture(UUID.randomUUID(), campaign, of, gm, ImageFormat.JPEG);
	}
}
