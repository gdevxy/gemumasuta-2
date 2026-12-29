package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import java.util.List;
import java.util.Optional;
import org.jspecify.annotations.Nullable;

/**
 * Rules put together from blocks. Whoever needs more than they can say gets a class in {@link OwnRules}.
 *
 * @param initiative null when the game has no initiative score
 */
public record FightBlocks(List<Track> tracks, @Nullable InitiativeRoll initiative, List<ShownNumber> numbers) implements FightRules {

	private static final int ONE_SQUARE = 1;

	@Override
	public CombatProfile combatProfile(Sheet sheet) {
		return new CombatProfile(tracks.stream().map(track -> track.of(sheet)).toList(), initiative == null ? null : initiative.of(sheet),
				numbers.stream().map(number -> number.of(sheet)).flatMap(Optional::stream).toList(), ONE_SQUARE, false);
	}
}
