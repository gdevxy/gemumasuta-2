package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.random.RandomGenerator;

/**
 * A book on its way.
 *
 * @param file the id it will be stored under
 * @param knownFile a stored file that seems to be the same, or null
 * @param askedFor the pieces that prove it
 * @param handle of the storage for the pieces that arrived, or null before the first
 * @param stored pieces that arrived
 * @param proven pieces that are the same in the known file
 */
public record Upload(UUID id, GmId gm, BookWords words, Pieces pieces, Fingerprint fingerprint, UUID file, UUID knownFile, List<Integer> askedFor,
		String handle, Set<Integer> stored, Set<Integer> proven, Instant since) {

	private static final int PROOFS = 3;

	public static Upload begin(GmId gm, BookWords words, Pieces pieces, Fingerprint fingerprint, UUID knownFile, RandomGenerator random) {
		return new Upload(UUID.randomUUID(), gm, words, pieces, fingerprint, UUID.randomUUID(), knownFile, pick(pieces, random), null, Set.of(), Set.of(), Instant.now());
	}

	private static List<Integer> pick(Pieces pieces, RandomGenerator random) {
		var all = new ArrayList<>(pieces.all());
		Collections.shuffle(all, random);
		return all.stream().limit(PROOFS).sorted().toList();
	}

	public boolean isKnown() {
		return knownFile != null;
	}

	public List<Integer> wanted() {
		return isKnown()
				? askedFor.stream().filter(piece -> !proven.contains(piece)).toList()
				: pieces.all().stream().filter(piece -> !stored.contains(piece)).toList();
	}
}
