package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.PlayerView;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.AccessLevel;
import lombok.Builder;

/**
 * Someone on the battleground.
 *
 * @param personId null for a player, whose sheet stays with the player
 * @param playerId who of the campaign it is, or null for everybody else and in fights stored before players had an id
 * @param initiative null when unknown, or when the game has none
 * @param profile null for a player
 * @param marks conditions, in the order they came
 * @param side whom they fight for. Players always fight for their own
 * @param damage how much each track has taken, of any kind
 * @param grave how much of that is of the graver kind, for tracks that know two
 * @param outByHand what the game master decided against the damage, or null when the damage decides
 */
@Builder(toBuilder = true, access = AccessLevel.PACKAGE)
public record Combatant(UUID id, String name, UUID personId, UUID playerId, UUID portraitId, int x, int y, boolean hidden, Integer initiative,
		CombatProfile profile, List<Attack> attacks, Map<String, Integer> damage, Map<String, Integer> grave,
		Boolean outByHand, List<String> marks, Side side) {

	private static final int LOWEST_SCORE = -99;
	private static final int HIGHEST_SCORE = 999;
	private static final int MOST_MARKS = 12;
	private static final int LONGEST_MARK = 40;

	static Combatant player(PlayerView player, String name, Spot spot) {
		return new Combatant(UUID.randomUUID(), name, null, player.id(), player.portraitId(), spot.x(), spot.y(), false, null, null, List.of(), Map.of(), Map.of(), null, List.of(), Side.PLAYERS);
	}

	public boolean player() {
		return personId == null;
	}

	/** Somebody of the story who fights alongside the players. */
	public boolean ally() {
		return !player() && side == Side.PLAYERS;
	}

	public boolean out() {
		return outByHand != null ? outByHand : outByDamage();
	}

	public Condition condition() {
		if (out()) {
			return Condition.OUT;
		}
		if (decidingTracks().anyMatch(track -> damageOn(track) > 0 && damageOn(track) >= track.badlyHurtAt())) {
			return Condition.BADLY_HURT;
		}
		return decidingTracks().anyMatch(track -> damageOn(track) > 0) ? Condition.HURT : Condition.UNHURT;
	}

	Combatant at(Spot spot) {
		return toBuilder().x(spot.x()).y(spot.y()).build();
	}

	Combatant withPortrait(UUID picture) {
		return toBuilder().portraitId(picture).build();
	}

	Combatant withHidden(boolean nowHidden) {
		return toBuilder().hidden(nowHidden).build();
	}

	Combatant on(Side chosen) {
		if (player()) {
			throw new InvalidInputException("Players always fight for their own side.");
		}
		if (chosen == null) {
			throw new InvalidInputException("Nobody said which side.");
		}
		return toBuilder().side(chosen).build();
	}

	Combatant withInitiative(Integer score) {
		if (score != null && (score < LOWEST_SCORE || score > HIGHEST_SCORE)) {
			throw new InvalidInputException("That is not an initiative score.");
		}
		return toBuilder().initiative(score).build();
	}

	Combatant withDamage(String trackKey, int level) {
		var track = track(trackKey);
		if (track.grades() != null) {
			throw new InvalidInputException("%s has two kinds of damage. Say whether it is %s or %s."
					.formatted(track.label(), track.grades().lighter(), track.grades().graver()));
		}
		if (level < 0 || level > track.most()) {
			throw new InvalidInputException("%s goes from 0 to %d.".formatted(track.label(), track.most()));
		}
		return suffering(with(damage, trackKey, level), grave);
	}

	/** How much of a blow counts. Only the lighter of two kinds may be halved, and healing never is. */
	int pointsOf(String trackKey, int amount, Harm harm) {
		var track = track(trackKey);
		if (harm == Harm.SPENT && amount < 0) {
			throw new InvalidInputException("Nobody can spend less than nothing.");
		}
		if (track.grades() == null) {
			return switch (harm) {
				case LIGHTER -> amount;
				case GRAVER -> throw new InvalidInputException(track.label() + " has only one kind of damage.");
				case SPENT -> throw new InvalidInputException("Nobody can spend %s.".formatted(track.label()));
			};
		}
		return harm == Harm.LIGHTER && amount > 0 && track.grades().lighterHalved() ? Math.ceilDiv(amount, 2) : amount;
	}

	/** Any number of points. What goes beyond the end of the track is lost, and a negative number heals. */
	Combatant hurtBy(String trackKey, int points, Harm harm) {
		var track = track(trackKey);
		if (track.grades() == null) {
			return withDamage(trackKey, (int) Math.clamp((long) damageOn(track) + points, 0, track.most()));
		}
		var before = marksOn(track);
		var after = points < 0 ? before.healed(-(long) points, harm == Harm.GRAVER) : before.struck(points, harm == Harm.GRAVER);
		return suffering(with(damage, trackKey, after.marked()), with(grave, trackKey, after.grave()));
	}

	/** Damage that puts someone out, or healing that brings them back, replaces what was decided by hand. */
	private Combatant suffering(Map<String, Integer> newDamage, Map<String, Integer> newGrave) {
		var hurt = toBuilder().damage(newDamage).grave(newGrave).build();
		return hurt.outByDamage() == outByDamage() ? hurt : hurt.decidedByDamage();
	}

	private static Map<String, Integer> with(Map<String, Integer> levels, String trackKey, int level) {
		var changed = new HashMap<>(levels);
		changed.put(trackKey, level);
		return Map.copyOf(changed);
	}

	/** What the game calls that kind of damage, or nothing where there is only one. */
	Optional<String> kindOf(String trackKey, Harm harm) {
		return Optional.ofNullable(track(trackKey).grades()).map(harm::nameIn);
	}

	String labelOf(String trackKey) {
		return track(trackKey).label();
	}

	Combatant withMark(String wanted, boolean on) {
		var mark = Inputs.requiredText("The condition", wanted, LONGEST_MARK);
		var others = marks.stream().filter(other -> !other.equalsIgnoreCase(mark));
		if (!on) {
			return toBuilder().marks(others.toList()).build();
		}
		var next = Stream.concat(others, Stream.of(mark)).toList();
		if (next.size() > MOST_MARKS) {
			throw new InvalidInputException(name + " has too many conditions already.");
		}
		return toBuilder().marks(next).build();
	}

	/** How many squares somebody is wide and high. The spot is the top left one. */
	public int space() {
		return profile == null ? 1 : profile.space();
	}

	boolean sameSquadAs(Combatant other) {
		return !id.equals(other.id) && profile != null && profile.squad() && personId.equals(other.personId) && side == other.side;
	}

	/** What is left for the next one of a squad. A track that puts nobody out leaves nothing, and neither does what somebody spends. */
	int tooMuch(String trackKey, int points, Harm harm) {
		var track = track(trackKey);
		if (!track.decides() || harm == Harm.SPENT) {
			return 0;
		}
		return track.grades() == null ? Math.max(0, damageOn(track) + points - track.outAt()) : marksOn(track).lostOf(points, harm == Harm.GRAVER);
	}

	boolean canTakeMore(String trackKey) {
		return towardsOut(track(trackKey)) < track(trackKey).outAt();
	}

	int distanceTo(Combatant other) {
		return Math.max(Math.abs(x - other.x), Math.abs(y - other.y));
	}

	Stream<Spot> squares() {
		return new Spot(x, y).block(space());
	}

	Combatant withOut(boolean nowOut) {
		return nowOut == outByDamage() ? decidedByDamage()
				: toBuilder().outByHand(nowOut).build();
	}

	private Combatant decidedByDamage() {
		return toBuilder().outByHand(null).build();
	}

	private boolean outByDamage() {
		return decidingTracks().anyMatch(track -> towardsOut(track) > 0 && towardsOut(track) >= track.outAt());
	}

	private DamageTrack track(String key) {
		return tracks().stream().filter(other -> other.key().equals(key)).findFirst()
				.orElseThrow(() -> new InvalidInputException(player() ? "Players keep track of their own damage." : name + " cannot be hurt that way."));
	}

	private int damageOn(DamageTrack track) {
		return damage.getOrDefault(track.key(), 0);
	}

	private int towardsOut(DamageTrack track) {
		return track.grades() == null ? damageOn(track) : marksOn(track).grave();
	}

	private GradedMarks marksOn(DamageTrack track) {
		return new GradedMarks(track.most(), damageOn(track), grave.getOrDefault(track.key(), 0));
	}

	private Stream<DamageTrack> decidingTracks() {
		return tracks().stream().filter(DamageTrack::decides);
	}

	private List<DamageTrack> tracks() {
		return profile == null ? List.of() : profile.tracks();
	}
}
