package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface Uploads {

	/** The oldest first. */
	List<Upload> of(GmId gm);

	Optional<Upload> find(GmId gm, UUID id);

	Optional<Upload> find(GmId gm, Fingerprint fingerprint, Pieces pieces);

	int count(GmId gm);

	/** Of the files on their way. */
	long bytes(GmId gm);

	void add(Upload upload);

	void revise(Upload upload, BookWords words);

	/** @return false when another piece was faster */
	boolean keepHandle(Upload upload, String handle);

	/** @param proof whether it was only compared with the known file */
	void arrived(Upload upload, int piece, boolean proof);

	/** @return false when it is somebody else's turn, or the upload is gone */
	boolean beginFinishing(Upload upload, UUID turn, Duration patience);

	/** @return false when the turn is over */
	boolean goOnFinishing(Upload upload, UUID turn, Duration patience);

	void stopFinishing(Upload upload, UUID turn);

	/** @return false when it is gone already */
	boolean remove(Upload upload);

	List<Upload> untouchedSince(Instant moment);
}
