package ch.gdevxy.gemumasuta.illustration;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;

/** Implemented by every context that refers to pictures of places. A picture nobody uses any more is removed. */
public interface PictureUsers {

	Set<UUID> inUse(Collection<UUID> pictures);
}
