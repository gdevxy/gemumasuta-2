package ch.gdevxy.gemumasuta.ruleset.application;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import ch.gdevxy.gemumasuta.ruleset.domain.Game.Availability;
import ch.gdevxy.gemumasuta.ruleset.domain.Games;
import ch.gdevxy.gemumasuta.ruleset.domain.Sheet;
import ch.gdevxy.gemumasuta.ruleset.domain.SheetCheck;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
class SupportedGames implements Rulesets {

	private final List<Game> known;

	SupportedGames(Games games, @Value("${gemumasuta.games.show-hidden:false}") boolean showHidden) {
		this.known = games.all().stream().filter(game -> showHidden || game.availability() != Availability.HIDDEN).toList();
	}

	@Override
	public List<GameSystem> all() {
		return known.stream().map(Game::system).toList();
	}

	@Override
	public List<GameSystem> offered() {
		return known.stream().filter(SupportedGames::isOffered).map(Game::system).toList();
	}

	@Override
	public GameSystem get(GameKey key) {
		return known(key).system();
	}

	@Override
	public GameSystem offered(GameKey key) {
		var game = known(key);
		if (!isOffered(game)) {
			throw new InvalidInputException("Nothing new can begin with %s any more. The stories and books you have go on working.".formatted(game.system().name()));
		}
		return game.system();
	}

	@Override
	public Map<String, String> check(GameKey key, Map<String, String> sheet) {
		return new SheetCheck(get(key)).check(new Sheet(sheet));
	}

	@Override
	public CombatProfile combatProfile(GameKey key, Map<String, String> sheet) {
		return known(key).fight().combatProfile(new Sheet(sheet));
	}

	@Override
	public List<CreatureSigns> creatureSigns() {
		return known.stream().map(Game::creatureSigns).toList();
	}

	/** A hidden game that is shown is there to be tried out, so it is offered as well. */
	private static boolean isOffered(Game game) {
		return game.availability() != Availability.RETIRED;
	}

	private Game known(GameKey key) {
		return known.stream().filter(game -> game.system().key().equals(key)).findFirst()
				.orElseThrow(() -> new NotFoundException("Game"));
	}
}
