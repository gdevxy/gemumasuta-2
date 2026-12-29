package ch.gdevxy.gemumasuta.ruleset.adapter.in.web;

import ch.gdevxy.gemumasuta.ruleset.Battlefield;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetSection;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.Words;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/games")
class GameController {

	private final Rulesets rulesets;

	GameController(Rulesets rulesets) {
		this.rulesets = rulesets;
	}

	@GetMapping
	List<Game> games() {
		var offered = rulesets.offered();
		return rulesets.all().stream().map(game -> Game.of(game, offered.contains(game))).toList();
	}

	@PostMapping("/{key}/combat-profile")
	CombatProfile combatProfile(@PathVariable GameKey key, @RequestBody SheetRequest request) {
		return rulesets.combatProfile(key, request.sheet());
	}

	record SheetRequest(Map<String, String> sheet) {
	}

	/** @param offered false when only what exists already can go on in it */
	record Game(GameKey key, String name, String setting, boolean checkedAgainstRulebook, List<SheetSection> sheet,
			TurnOrder turnOrder, Words words, Battlefield battlefield, boolean offered) {

		static Game of(GameSystem system, boolean offered) {
			return new Game(system.key(), system.name(), system.setting(), system.checkedAgainstRulebook(),
					system.sheet(), system.turnOrder(), system.words(), system.battlefield(), offered);
		}
	}
}
