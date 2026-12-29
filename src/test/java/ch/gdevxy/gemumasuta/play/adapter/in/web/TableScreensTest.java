package ch.gdevxy.gemumasuta.play.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.play.application.TableState;
import ch.gdevxy.gemumasuta.play.domain.TableView;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.time.Duration;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class TableScreensTest {

	private final TableScreens screens = new TableScreens(Duration.ofMinutes(1));

	@AfterEach
	void disconnect() {
		screens.disconnectAll();
	}

	@Test
	void a_table_has_room_for_a_limited_number_of_screens() {
		IntStream.range(0, TableScreens.MOST_SCREENS).forEach(_ -> screens.open("code", TableScreensTest::state));

		assertThatExceptionOfType(ResponseStatusException.class).isThrownBy(() -> screens.open("code", TableScreensTest::state));
		screens.open("other", TableScreensTest::state);

		assertThat(screens.watching("code")).isEqualTo(TableScreens.MOST_SCREENS);
	}

	@Test
	void an_unknown_table_leaves_nothing_behind() {
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> screens.open("code", () -> {
			throw new NotFoundException("Table");
		}));

		assertThat(screens.watching("code")).isZero();
	}

	private static TableState state() {
		return new TableState(1, new TableView(GameKeys.SHADOWRUN, 1, null, null, null, List.of(), List.of()));
	}
}
