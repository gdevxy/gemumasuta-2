package ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param memory what the process that opens files may use besides the application's own memory, as for -Xmx
 * @param patience how long one answer may take, such as one page
 */
@ConfigurationProperties("gemumasuta.bookshelf.reader")
record ReaderSettings(@DefaultValue("384m") String memory, @DefaultValue("40s") Duration patience) {
}
