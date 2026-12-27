package ch.gdevxy.gemumasuta.bookshelf.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.bookshelf.adapter.in.web.ByteRange.UnsatisfiableException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class ByteRangeTest {

	@ParameterizedTest
	@CsvSource({"bytes=0-9, 0, 10", "bytes=90-, 90, 10", "bytes=-5, 95, 5", "bytes=-500, 0, 100", "bytes=50-1000, 50, 50", "bytes=99-99, 99, 1"})
	void a_part_of_the_file(String header, long from, long length) throws UnsatisfiableException {
		assertThat(ByteRange.of(header, 100)).contains(new ByteRange(from, length));
	}

	@ParameterizedTest
	@ValueSource(strings = {"bytes=100-", "bytes=200-300", "bytes=-0"})
	void nothing_of_the_file(String header) {
		assertThatExceptionOfType(UnsatisfiableException.class).isThrownBy(() -> ByteRange.of(header, 100));
	}

	@ParameterizedTest
	@ValueSource(strings = {"bytes=-", "bytes=9-3", "bytes=0-1,5-6", "pages=1-2", "bytes=99999999999999999999-"})
	void what_makes_no_sense_is_the_whole_file(String header) throws UnsatisfiableException {
		assertThat(ByteRange.of(header, 100)).isEmpty();
	}

	@Test
	void without_a_range_it_is_the_whole_file() throws UnsatisfiableException {
		assertThat(ByteRange.of(null, 100)).isEmpty();
	}
}
