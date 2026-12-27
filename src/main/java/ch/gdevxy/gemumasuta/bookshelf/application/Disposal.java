package ch.gdevxy.gemumasuta.bookshelf.application;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookFiles;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/** Takes files out of the storage and off the desk that nobody has any more. What fails is tried again later. */
@Slf4j
@Service
@RequiredArgsConstructor
public class Disposal {

	private final StoredFiles stored;
	private final BookFiles files;
	private final Desk desk;

	public void clear() {
		for (var file : stored.discarded()) {
			try {
				desk.clear(file.file());
				files.delete(file.file(), file.handle());
				stored.forget(file);
			} catch (RuntimeException e) {
				log.warn("A book nobody has any more stays in the storage for now", e);
			}
		}
	}
}
