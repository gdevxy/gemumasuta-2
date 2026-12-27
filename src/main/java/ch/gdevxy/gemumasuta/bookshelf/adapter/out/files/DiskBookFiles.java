package ch.gdevxy.gemumasuta.bookshelf.adapter.out.files;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.channels.Channels;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.util.Optional;
import java.util.UUID;

/** File names are made from the id alone, so nothing a visitor sends can reach another path. */
class DiskBookFiles implements BookFiles {

	private static final String PIECES = ".pieces";
	private static final String COVER = ".jpg";

	private final Path directory;

	DiskBookFiles(Path directory) {
		this.directory = directory.toAbsolutePath().normalize();
	}

	@Override
	public String begin(UUID file) {
		return PIECES;
	}

	@Override
	public void write(UUID file, String handle, int piece, byte[] content) {
		put(pieces(file).resolve(String.valueOf(piece)), content);
	}

	private void put(Path target, byte[] content) {
		try {
			Files.createDirectories(target.getParent());
			var arriving = Files.createTempFile(target.getParent(), "arriving", null);
			Files.write(arriving, content);
			Files.move(arriving, target, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Override
	public void assemble(UUID file, String handle, int pieces) {
		if (Files.exists(whole(file))) {
			return;
		}
		try {
			var arriving = Files.createTempFile(directory, file.toString(), ".whole");
			try (var output = Files.newOutputStream(arriving)) {
				for (int piece = 0; piece < pieces; piece++) {
					Files.copy(pieces(file).resolve(String.valueOf(piece)), output);
				}
			}
			Files.move(arriving, whole(file), StandardCopyOption.ATOMIC_MOVE);
			deletePieces(file);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Override
	public InputStream read(UUID file, long from, long length) {
		try {
			var channel = FileChannel.open(whole(file), StandardOpenOption.READ).position(from);
			return new Part(Channels.newInputStream(channel), length);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Override
	public void writeCover(UUID file, byte[] jpeg) {
		put(directory.resolve(file + COVER), jpeg);
	}

	@Override
	public Optional<byte[]> cover(UUID file) {
		try {
			return Optional.of(Files.readAllBytes(directory.resolve(file + COVER)));
		} catch (NoSuchFileException _) {
			return Optional.empty();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Override
	public void delete(UUID file, String handle) {
		try {
			Files.deleteIfExists(whole(file));
			Files.deleteIfExists(directory.resolve(file + COVER));
			deletePieces(file);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private void deletePieces(UUID file) throws IOException {
		if (Files.exists(pieces(file))) {
			try (var pieces = Files.list(pieces(file))) {
				for (var piece : pieces.toList()) {
					Files.deleteIfExists(piece);
				}
			}
			Files.deleteIfExists(pieces(file));
		}
	}

	private Path whole(UUID file) {
		return directory.resolve(file + ".pdf");
	}

	private Path pieces(UUID file) {
		return directory.resolve(file + PIECES);
	}

	private static final class Part extends FilterInputStream {

		private long left;

		Part(InputStream file, long length) {
			super(file);
			this.left = length;
		}

		@Override
		public int read() throws IOException {
			var next = new byte[1];
			return read(next, 0, 1) < 0 ? -1 : Byte.toUnsignedInt(next[0]);
		}

		@Override
		public int read(byte[] target, int offset, int length) throws IOException {
			int count = left == 0 ? -1 : super.read(target, offset, (int) Math.min(length, left));
			left -= Math.max(0, count);
			return count;
		}
	}
}
