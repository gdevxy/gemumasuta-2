package ch.gdevxy.gemumasuta.illustration.adapter.out.files;

import ch.gdevxy.gemumasuta.illustration.application.IllustrationSettings;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** File names are made from the id alone, so nothing a visitor sends can reach another path. */
@Component
class DiskPictureFiles implements PictureFiles {

	private final Path directory;

	DiskPictureFiles(IllustrationSettings settings) {
		this.directory = settings.directory().toAbsolutePath().normalize();
	}

	@Override
	public void write(UUID picture, byte[] content) {
		try {
			Files.createDirectories(directory);
			Files.write(fileOf(picture), content);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Override
	public Optional<byte[]> read(UUID picture) {
		try {
			return Optional.of(Files.readAllBytes(fileOf(picture)));
		} catch (NoSuchFileException e) {
			return Optional.empty();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Override
	public void delete(UUID picture) {
		try {
			Files.deleteIfExists(fileOf(picture));
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private Path fileOf(UUID picture) {
		return directory.resolve(picture.toString());
	}
}
