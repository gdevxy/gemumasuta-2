package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface Books {

	/** By game and title. */
	List<ShelvedBook> of(GmId gm);

	List<ShelvedBook> of(GmId gm, GameKey game);

	Optional<ShelvedBook> find(GmId gm, UUID id);

	boolean has(GmId gm, Fingerprint fingerprint);

	int count(GmId gm);

	/** Of the files on the shelf, each in full whoever else has it. */
	long bytes(GmId gm);

	/** Keeps others from adding a book or an upload for this game master until the transaction ends. */
	void reserve(GmId gm);

	/** The book that came with an upload, which itself is gone. */
	Optional<ShelvedBook> broughtBy(GmId gm, UUID upload);

	/** @return false when this game master has the file already */
	boolean add(GmId gm, UUID id, UUID file, UUID upload, BookWords words);

	boolean revise(GmId gm, UUID id, BookWords words);

	boolean stopAt(GmId gm, UUID id, int page);

	void remove(GmId gm, UUID id);

	List<PageRef> find(GmId gm, List<Place> places);
}
