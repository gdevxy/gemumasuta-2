package ch.gdevxy.gemumasuta.ruleset.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class SupportedGamesTest {

	private static final GameKey OFFERED = new GameKey("kettles");
	private static final GameKey RETIRED = new GameKey("spoons");
	private static final GameKey HIDDEN = new GameKey("whispers");

	private final SupportedGames games = new SupportedGames(RealGames::madeUp, false);

	@Test
	void a_hidden_game_is_unknown() {
		assertThat(keys(games.all())).containsExactly(OFFERED, RETIRED);
		assertThat(games.creatureSigns()).hasSize(2);
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> games.get(HIDDEN));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> games.offered(HIDDEN));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> games.check(HIDDEN, Map.of()));
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> games.combatProfile(HIDDEN, Map.of()));
	}

	@Test
	void a_hidden_game_is_like_any_other_where_it_is_shown() {
		var everything = new SupportedGames(RealGames::madeUp, true);

		assertThat(keys(everything.all())).containsExactly(OFFERED, RETIRED, HIDDEN);
		assertThat(keys(everything.offered())).containsExactly(OFFERED, HIDDEN);
		assertThat(everything.offered(HIDDEN).name()).isEqualTo("Whispers");
	}

	@Test
	void a_retired_game_goes_on_but_begins_nothing_new() {
		assertThat(keys(games.offered())).containsExactly(OFFERED);
		assertThat(games.get(RETIRED).name()).isEqualTo("Spoons");
		assertThat(games.check(RETIRED, Map.of("heat", "4"))).containsEntry("heat", "4");
		assertThat(games.combatProfile(RETIRED, Map.of("heat", "4")).tracks().getFirst().outAt()).isEqualTo(4);
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> games.offered(RETIRED))
				.withMessage("Nothing new can begin with Spoons any more. The stories and books you have go on working.");
	}

	private static List<GameKey> keys(List<GameSystem> games) {
		return games.stream().map(GameSystem::key).toList();
	}
}
