package ch.gdevxy.gemumasuta.illustration.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionOperations;

class GalleryTest {

	private final Pictures pictures = mock(Pictures.class);
	private final PictureFiles files = mock(PictureFiles.class);
	private final Gallery gallery = new Gallery(pictures, files, List.of(), TransactionOperations.withoutTransaction());

	@Test
	void a_failed_upload_leaves_nothing_behind() {
		doThrow(new IllegalStateException("write")).when(files).write(any(), any());

		assertThatThrownBy(this::hang).hasMessage("write");

		verify(pictures).remove(any());
		verify(pictures, never()).markReplaced(any());
	}

	@Test
	void a_picture_that_cannot_be_removed_after_a_failed_upload_is_left_to_the_clean_up() {
		doThrow(new IllegalStateException("write")).when(files).write(any(), any());
		doThrow(new IllegalStateException("delete")).when(files).delete(any());

		assertThatThrownBy(this::hang).hasMessage("write")
				.satisfies(e -> assertThat(e.getSuppressed()).singleElement().extracting(Throwable::getMessage).isEqualTo("delete"));

		verify(pictures).markReplaced(any());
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
}
