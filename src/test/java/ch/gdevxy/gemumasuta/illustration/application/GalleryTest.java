package ch.gdevxy.gemumasuta.illustration.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionOperations;

class GalleryTest {

	private final Pictures pictures = mock(Pictures.class);
	private final PictureFiles files = mock(PictureFiles.class);
	private final Gallery gallery = new Gallery(pictures, files, List.of(), TransactionOperations.withoutTransaction());

	@BeforeEach
	void whatever_goes_was_there() {
		when(pictures.discard(any())).thenAnswer(call -> List.copyOf(call.<Collection<UUID>>getArgument(0)));
	}

	@Test
	void a_failed_upload_leaves_nothing_behind() {
		doThrow(new IllegalStateException("write")).when(files).write(any(), any());

		assertThatThrownBy(this::hang).hasMessage("write");

		var inOrder = inOrder(pictures, files);
		inOrder.verify(pictures).discard(any());
		inOrder.verify(files).delete(any());
		inOrder.verify(pictures).forget(any(), any());
	}

	@Test
	void a_file_that_cannot_be_removed_after_a_failed_upload_is_left_to_the_clean_up() {
		doThrow(new IllegalStateException("write")).when(files).write(any(), any());
		doThrow(new IllegalStateException("delete")).when(files).delete(any());

		assertThatThrownBy(this::hang).hasMessage("write");

		verify(pictures).discard(any());
		verify(pictures, never()).forget(any(), any());
	}

	@Test
	void whoever_uploads_learns_what_failed_first() {
		doThrow(new IllegalStateException("write")).when(files).write(any(), any());
		doThrow(new IllegalStateException("database")).when(pictures).discard(any());

		assertThatThrownBy(this::hang).hasMessage("write")
				.satisfies(e -> assertThat(e.getSuppressed()).singleElement().extracting(Throwable::getMessage).isEqualTo("database"));
	}

	@Test
	void a_storage_that_does_not_answer_is_not_asked_for_every_picture() {
		var gm = new GmId(UUID.randomUUID());
		when(pictures.ofOwner(gm)).thenReturn(List.of(picture(gm), picture(gm)));
		doThrow(new IllegalStateException("delete")).when(files).delete(any());

		gallery.clear(gm);

		verify(files, times(1)).delete(any());
	}

	@Test
	void a_picture_whose_story_was_removed_while_it_was_stored_leaves_no_file() {
		when(pictures.isStillThere(any())).thenReturn(false);

		assertThatThrownBy(this::hang).isInstanceOf(NotFoundException.class);

		var inOrder = inOrder(files);
		inOrder.verify(files).write(any(), any());
		inOrder.verify(files).delete(any());
	}

	private void hang() {
		gallery.hang(new GmId(UUID.randomUUID()), new CampaignId(UUID.randomUUID()), null, new Painting(new byte[] {1, 2, 3}, ImageFormat.PNG));
	}

	private static Picture picture(GmId gm) {
		return new Picture(UUID.randomUUID(), new CampaignId(UUID.randomUUID()), null, gm, ImageFormat.JPEG);
	}
}
