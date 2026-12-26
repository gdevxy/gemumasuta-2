package ch.gdevxy.gemumasuta.illustration.adapter.out.files;

import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;

class DiskPictureFilesTest extends PictureFilesContract {

	@TempDir
	Path directory;

	@Override
	PictureFiles files() {
		return new DiskPictureFiles(directory.resolve("pictures"));
	}
}
