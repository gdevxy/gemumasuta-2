package ch.gdevxy.gemumasuta.ruleset;

import java.util.List;
import java.util.Map;

public interface Rulesets {

	/** Every game somebody may have a story in, also where nothing new can begin. */
	List<GameSystem> all();

	/** The games in which something new can begin. */
	List<GameSystem> offered();

	/** @throws ch.gdevxy.gemumasuta.shared.NotFoundException when the game is not supported */
	GameSystem get(GameKey key);

	/**
	 * For whatever begins a new story or brings a new book.
	 *
	 * @throws ch.gdevxy.gemumasuta.shared.NotFoundException when the game is not supported
	 * @throws ch.gdevxy.gemumasuta.shared.InvalidInputException when nothing new can begin with it any more
	 */
	GameSystem offered(GameKey key);

	/**
	 * Drops blank values and rejects unknown fields and values of the wrong kind.
	 *
	 * @throws ch.gdevxy.gemumasuta.shared.InvalidInputException naming the field that is wrong
	 */
	Map<String, String> check(GameKey key, Map<String, String> sheet);

	/** Never fails on an incomplete sheet: missing values fall back to an average person. */
	CombatProfile combatProfile(GameKey key, Map<String, String> sheet);

	/** How creatures look in books, one for each game. */
	List<CreatureSigns> creatureSigns();
}
