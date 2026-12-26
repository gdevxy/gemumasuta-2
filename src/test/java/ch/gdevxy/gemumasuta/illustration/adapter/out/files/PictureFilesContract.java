package ch.gdevxy.gemumasuta.illustration.adapter.out.files;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** What every place for pictures must do. */
abstract class PictureFilesContract {

	private static final byte[] FIRST = {1, 2, 3, 0, -1};
	private static final byte[] SECOND = {4, 5};

	private final UUID picture = UUID.randomUUID();

	abstract PictureFiles files();

	@Test
	void what_was_written_can_be_read() {
		files().write(picture, FIRST);
		assertThat(files().read(picture)).contains(FIRST);
	}

	@Test
	void writing_again_replaces_the_picture() {
		files().write(picture, FIRST);
		files().write(picture, SECOND);
		assertThat(files().read(picture)).contains(SECOND);
	}

	@Test
	void a_picture_nobody_wrote_is_absent() {
		assertThat(files().read(picture)).isEmpty();
	}

	@Test
	void a_deleted_picture_is_gone() {
		files().write(picture, FIRST);
		files().delete(picture);
		assertThat(files().read(picture)).isEmpty();
	}

	@Test
	void deleting_a_picture_that_is_gone_does_nothing() {
		assertThatCode(() -> files().delete(picture)).doesNotThrowAnyException();
	}
}
