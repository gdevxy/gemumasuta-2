package ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf;

import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Heading;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.List;

/** What the process that opens a file is asked for, as one line of JSON. It answers with one line for each thing. */
record Task(What what, String file, int firstPage, List<Heading> path, List<CreatureSigns> creatures) {

	enum What { INSPECT, COVER, READ }

	/**
	 * @param jpeg null when there is none
	 * @param trouble why there is none
	 */
	record Cover(byte[] jpeg, String trouble) {
	}

	/** Comes before the pages. */
	record Begun(Language language) {
	}
}
