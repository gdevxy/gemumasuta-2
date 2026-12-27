package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PictureEditor;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.concurrent.locks.Lock;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Checks and redraws what game masters bring themselves, which leaves nothing hidden in the file. */
@Service
@RequiredArgsConstructor
public class UploadedPictures {

	public static final int LARGEST = 8 * 1024 * 1024;

	private final PictureEditor editor;
	private final Lock editing = new ReentrantLock();

	Painting accept(byte[] content) {
		if (content.length > LARGEST) {
			throw new InvalidInputException("This picture is too large. Use one of at most 8 MB.");
		}
		var picture = ImageFormat.of(content).flatMap(_ -> oneAtATime(() -> editor.redraw(content)))
				.orElseThrow(() -> new InvalidInputException("This picture cannot be opened. Use a JPEG or a PNG."));
		return new Painting(picture, ImageFormat.JPEG);
	}

	/** An open picture takes a lot of memory, and everyone at a table asks for the same one at the same time. */
	<T> T oneAtATime(Supplier<T> work) {
		editing.lock();
		try {
			return work.get();
		} finally {
			editing.unlock();
		}
	}
}
