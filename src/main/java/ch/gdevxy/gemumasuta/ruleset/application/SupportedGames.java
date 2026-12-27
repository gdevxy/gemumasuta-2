package ch.gdevxy.gemumasuta.ruleset.application;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.ruleset.domain.DrawSteel;
import ch.gdevxy.gemumasuta.ruleset.domain.FifthEdition;
import ch.gdevxy.gemumasuta.ruleset.domain.GameRules;
import ch.gdevxy.gemumasuta.ruleset.domain.ParanoiaPerfectEdition;
import ch.gdevxy.gemumasuta.ruleset.domain.ShadowrunSixthWorld;
import ch.gdevxy.gemumasuta.ruleset.domain.Sheet;
import ch.gdevxy.gemumasuta.ruleset.domain.SheetCheck;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
class SupportedGames implements Rulesets {

	private final List<GameRules> games = List.of(new ShadowrunSixthWorld(), new ParanoiaPerfectEdition(), new FifthEdition(), new DrawSteel());

	@Override
	public List<GameSystem> all() {
		return games.stream().map(GameRules::system).toList();
	}

	@Override
	public GameSystem get(GameKey key) {
		return rules(key).system();
	}

	@Override
	public Map<String, String> check(GameKey key, Map<String, String> sheet) {
		return new SheetCheck(get(key)).check(new Sheet(sheet));
	}

	@Override
	public CombatProfile combatProfile(GameKey key, Map<String, String> sheet) {
		return rules(key).combatProfile(new Sheet(sheet));
	}

	@Override
	public List<CreatureSigns> creatureSigns() {
		return games.stream().map(GameRules::creatureSigns).toList();
	}

	private GameRules rules(GameKey key) {
		return games.stream().filter(game -> game.system().key().equals(key)).findFirst()
				.orElseThrow(() -> new NotFoundException("Game"));
	}
}
