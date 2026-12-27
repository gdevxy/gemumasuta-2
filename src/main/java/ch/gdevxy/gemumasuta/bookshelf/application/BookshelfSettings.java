package ch.gdevxy.gemumasuta.bookshelf.application;

import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param desk where books lie while they are read, or null for the usual place for temporary files
 * @param turn how long one book is read while others wait
 * @param patience how long a page may take, until somebody else may read the book
 * @param finishing how long whoever puts a book on a shelf may be silent, until somebody else may go on
 * @param waiting how long an answer waits for a book that somebody else puts on the shelf. Less than the 100 seconds after which Cloudflare gives up
 */
@ConfigurationProperties("gemumasuta.bookshelf")
public record BookshelfSettings(Path desk, @DefaultValue("20s") Duration turn, @DefaultValue("2m") Duration patience,
		@DefaultValue("1m") Duration finishing, @DefaultValue("80s") Duration waiting) {
}
