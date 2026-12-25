package ch.gdevxy.gemumasuta.illustration;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.List;
import java.util.UUID;

public interface MapPictures {

	/** @return the picture as a JPEG, with nothing left of what the dark areas showed */
	byte[] darkened(GmId owner, UUID picture, List<Area> dark);

	/** Measured in parts of the whole picture, from 0 to 1. */
	record Area(double x, double y, double w, double h) {
	}
}
