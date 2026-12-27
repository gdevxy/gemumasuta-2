package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Heading;
import java.util.List;
import java.util.UUID;

/**
 * The right to read one file for a while.
 *
 * @param id changes with every turn, so that nobody writes after their turn is over
 * @param read how many pages are done
 * @param attempts how often somebody began and got nowhere since
 * @param givenUp how many pages were given up
 * @param path the headings that go on after the last page
 */
public record Turn(UUID id, UUID file, long size, int pages, int read, int attempts, int givenUp, List<Heading> path, boolean coverTried) {
}
