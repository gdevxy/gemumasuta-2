package ch.gdevxy.gemumasuta.assistant.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class FiguresTest {

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"Roll 2d6 + 3 | 2d6 3", "2W6+3 Schaden | 2d6 3", "a d20 | 1d20", "D% | 1d100", "1,000 coins | 1000", "1.000 Mark | 1000", "2,5 km | 2.5",
			"a penalty of -2 | -2", "3-5 rounds | 3 5", "1/4 of it | 1/4", "three kettles | 3", "drei Kessel | 3", "trois et dix | 3 10",
			"12P, 5S | 12 5", "DC 15 | 15", "Everyone waits | ", "once a day, one elf | ", "AC15 | 15"})
	void numbers_and_dice_are_read_however_they_are_written(String text, String figures) {
		assertThat(Figures.in(text)).containsExactlyInAnyOrder(figures == null ? new String[0] : figures.split(" "));
	}

	@Test
	void a_text_supports_more_than_it_claims() {
		assertThat(Figures.supportedBy("one kettle, -2, 3/4, once")).contains("1", "2", "-2", "3/4", "3", "4", "11");
	}

	@Test
	void parts_of_dice_support_no_number() {
		assertThat(Figures.supportedBy("2d6")).containsExactly("2d6");
	}
}
