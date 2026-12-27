package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.illustration.MapPictures.Area;
import java.util.List;
import java.util.Optional;

public interface PictureEditor {

	/** @return the same picture as a clean JPEG the right way up, or nothing when it cannot be opened or is enormous */
	Optional<byte[]> redraw(byte[] content);

	byte[] darken(byte[] content, List<Area> areas);
}
