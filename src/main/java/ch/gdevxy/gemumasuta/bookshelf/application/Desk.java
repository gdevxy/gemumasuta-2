package ch.gdevxy.gemumasuta.bookshelf.application;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.channels.FileChannel;
import java.nio.channels.OverlappingFileLockException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.security.DigestOutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Copies of books that are being opened. They are lost with the disk, and nothing depends on them.
 * There are never more than four: two that lie here, one that is copied for the reader, and one that arrives.
 */
@Component
class Desk {

	private static final int MOST = 2;
	private static final String NAME = "gemumasuta-books";
	private static final String IN_USE = "in-use";
	private static final int PART = 64 * 1024;

	private final BookFiles files;
	private final Path place;
	private final FileChannel inUse;
	private UUID open;

	Desk(BookFiles files, BookshelfSettings settings) throws IOException {
		this.files = files;
		var desks = settings.desk() == null ? Path.of(System.getProperty("java.io.tmpdir")) : Files.createDirectories(settings.desk());
		clearLeftBehind(desks);
		this.place = Files.createTempDirectory(desks, NAME);
		this.inUse = FileChannel.open(place.resolve(IN_USE), StandardOpenOption.CREATE, StandardOpenOption.WRITE);
		inUse.lock();
	}

	/** Whoever was stopped without a warning could not clear their own. */
	private static void clearLeftBehind(Path desks) throws IOException {
		try (var others = Files.newDirectoryStream(desks, NAME + "*")) {
			for (var other : others) {
				if (isLeftBehind(other)) {
					clear(other);
				}
			}
		}
	}

	private static boolean isLeftBehind(Path desk) {
		try (var channel = FileChannel.open(desk.resolve(IN_USE), StandardOpenOption.WRITE); var lock = channel.tryLock()) {
			return lock != null;
		} catch (IOException | OverlappingFileLockException _) {
			return false;
		}
	}

	private static void clear(Path desk) throws IOException {
		try (var files = Files.walk(desk)) {
			for (var file : files.sorted(Comparator.reverseOrder()).toList()) {
				Files.deleteIfExists(file);
			}
		}
	}

	/**
	 * Belongs to whoever made it, until it is laid down for the readers or thrown away.
	 *
	 * @param sha256 of what was really copied
	 */
	record Copy(UUID file, Path path, String sha256) {
	}

	Copy copy(UUID file, long size) {
		try {
			var digest = MessageDigest.getInstance("SHA-256");
			var arriving = Files.createTempFile(place, "arriving", null);
			try (var content = files.read(file, 0, size); var output = new DigestOutputStream(Files.newOutputStream(arriving), digest)) {
				content.transferTo(output);
			} catch (IOException | RuntimeException e) {
				Files.deleteIfExists(arriving);
				throw e;
			}
			return new Copy(file, arriving, HexFormat.of().formatHex(digest.digest()));
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		} catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	/** Whoever asks removes the file. It ends early when more arrives than expected. */
	Path receive(InputStream content, int most) throws IOException {
		var arriving = Files.createTempFile(place, "piece", null);
		try (var output = Files.newOutputStream(arriving)) {
			var part = new byte[PART];
			int left = most;
			for (int read = content.read(part, 0, Math.min(PART, left)); read > 0; read = content.read(part, 0, Math.min(PART, left))) {
				output.write(part, 0, read);
				left -= read;
			}
			return arriving;
		} catch (IOException | RuntimeException e) {
			Files.deleteIfExists(arriving);
			throw e;
		}
	}

	/** The one opened last stays until another is opened. @return the copy that lies there already, or a new one */
	Path open(UUID file, long size) {
		if (!isOpened(file)) {
			layDown(copy(file, size));
		}
		return copyOf(file);
	}

	private synchronized boolean isOpened(UUID file) {
		open = file;
		if (Files.exists(copyOf(file))) {
			return true;
		}
		makeRoom();
		return false;
	}

	synchronized void layDown(Copy copy) {
		makeRoom();
		try {
			Files.move(copy.path(), copyOf(copy.file()), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	void throwAway(Copy copy) {
		delete(copy.path());
	}

	/** Keeps the one that is open, then the newest. */
	private void makeRoom() {
		try (var copies = Files.list(place)) {
			var lying = copies.filter(copy -> copy.toString().endsWith(".pdf"))
					.sorted(Comparator.comparing((Path copy) -> open != null && copy.equals(copyOf(open))).thenComparing(copy -> copy.toFile().lastModified())).toList();
			for (var copy : lying.subList(0, Math.max(0, lying.size() - MOST + 1))) {
				Files.deleteIfExists(copy);
			}
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	void clear(UUID file) {
		delete(copyOf(file));
	}

	private static void delete(Path copy) {
		try {
			Files.deleteIfExists(copy);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private Path copyOf(UUID file) {
		return place.resolve(file + ".pdf");
	}

	@PreDestroy
	void clearAll() throws IOException {
		inUse.close();
		clear(place);
	}
}
