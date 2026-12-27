package ch.gdevxy.gemumasuta.bookshelf.adapter.out.files;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import java.nio.file.Path;
import org.junit.jupiter.api.io.TempDir;

class DiskBookFilesTest extends BookFilesContract {

	@TempDir
	Path directory;

	@Override
	BookFiles files() {
		return new DiskBookFiles(directory.resolve("books"));
	}
}
