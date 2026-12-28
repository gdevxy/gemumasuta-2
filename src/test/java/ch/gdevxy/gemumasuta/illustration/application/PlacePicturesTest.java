package ch.gdevxy.gemumasuta.illustration.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.Pictures;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionOperations;

class PlacePicturesTest {

	private static final byte[] DARK = {7};

	private final GmId gm = new GmId(UUID.randomUUID());
	private final Pictures pictures = mock(Pictures.class);
	private final PictureFiles files = mock(PictureFiles.class);
	private final PictureEditor editor = mock(PictureEditor.class);
	private final Gallery gallery = new Gallery(pictures, files, List.of(), TransactionOperations.withoutTransaction());
	private final PlacePictures places = new PlacePictures(mock(Worlds.class), mock(Rulesets.class), gallery, new UploadedPictures(editor), editor);

	@Test
	void a_picture_that_is_slow_to_arrive_does_not_hold_up_the_others() throws Exception {
		var slow = known();
		var quick = known();
		var asked = new CountDownLatch(1);
		var arrived = new CountDownLatch(1);
		when(files.read(slow)).thenAnswer(_ -> {
			asked.countDown();
			arrived.await();
			return Optional.of(new byte[] {1});
		});
		when(files.read(quick)).thenReturn(Optional.of(new byte[] {2}));
		when(editor.darken(any(), any())).thenReturn(DARK);

		try (var tables = Executors.newVirtualThreadPerTaskExecutor()) {
			try {
				var waiting = tables.submit(() -> places.darkened(gm, slow, List.of()));
				assertThat(asked.await(5, TimeUnit.SECONDS)).isTrue();

				assertThat(tables.submit(() -> places.darkened(gm, quick, List.of())).get(5, TimeUnit.SECONDS)).isEqualTo(DARK);

				arrived.countDown();
				assertThat(waiting.get(5, TimeUnit.SECONDS)).isEqualTo(DARK);
			} finally {
				arrived.countDown();
			}
		}
	}

	private UUID known() {
		var id = UUID.randomUUID();
		when(pictures.find(id)).thenReturn(Optional.of(new Picture(id, CampaignId.random(), null, gm, ImageFormat.JPEG)));
		return id;
	}
}
