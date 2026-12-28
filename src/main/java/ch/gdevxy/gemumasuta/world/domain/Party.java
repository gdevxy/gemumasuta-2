package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Stream;

/** The players of a campaign, in the order they were written. The constructor accepts whatever was stored. */
public record Party(List<Player> players) {

	private static final Party NOBODY = new Party(List.of());
	private static final int MOST_PLAYERS = 20;
	private static final int LONGEST_NAME = 200;

	public Party {
		players = List.copyOf(players);
	}

	/** @param id null for somebody new */
	public record Entry(UUID id, String name) {
	}

	public static Party called(List<String> names) {
		return NOBODY.renamed(names);
	}

	/**
	 * The entries decide, and names alone are for whoever knows no entries.
	 * An open page from before players had an id sends back the entries it was given, untouched, beside the names it changed.
	 */
	public Party written(List<Entry> entries, List<String> names) {
		if (entries == null) {
			return names == null ? this : renamed(names);
		}
		var revised = revised(entries);
		return names != null && revised.equals(this) && !named(names).equals(names()) ? renamed(names) : revised;
	}

	private static List<String> named(List<String> names) {
		return Inputs.list("Players", names, MOST_PLAYERS).stream().map(Party::tidy).filter(name -> !name.isEmpty()).toList();
	}

	/** Everybody who is listed plays, also without a name, because it may just be written. Known ids keep their portrait. */
	public Party revised(List<Entry> entries) {
		var listed = Inputs.list("Players", entries, MOST_PLAYERS).stream().map(this::player).toList();
		if (listed.stream().map(Player::id).distinct().count() < listed.size()) {
			throw new InvalidInputException("Somebody is in the list of players twice");
		}
		return new Party(listed);
	}

	private Player player(Entry entry) {
		var name = tidy(entry.name());
		return find(entry.id()).map(known -> known.renamed(name))
				.orElseGet(() -> new Player(Objects.requireNonNullElseGet(entry.id(), UUID::randomUUID), name, null));
	}

	/**
	 * For whoever knows only names: the same name is the same player, and a new name on the place of an old one is that player renamed.
	 * Nobody can leave out a player whose name they never saw, so players without one stay.
	 */
	public Party renamed(List<String> names) {
		var written = Inputs.list("Players", names, MOST_PLAYERS).stream().map(Party::tidy).toList();
		var open = new ArrayList<>(players);
		var found = new Player[written.size()];
		for (int place = 0; place < found.length; place++) {
			var name = written.get(place);
			found[place] = name.isEmpty() ? null : takeFirst(open, known -> known.name().equals(name)).orElse(null);
		}
		for (int place = 0; place < found.length; place++) {
			if (found[place] == null) {
				var before = place < players.size() ? players.get(place) : null;
				found[place] = takeFirst(open, known -> known == before).orElseGet(() -> Player.called("")).renamed(written.get(place));
			}
		}
		var listed = Stream.of(found).filter(player -> !player.name().isEmpty() || player.portrait() != null);
		return new Party(Stream.concat(listed, open.stream().filter(player -> player.name().isEmpty())).limit(MOST_PLAYERS).toList());
	}

	private static Optional<Player> takeFirst(List<Player> open, Predicate<Player> wanted) {
		var taken = open.stream().filter(wanted).findFirst();
		taken.ifPresent(open::remove);
		return taken;
	}

	private static String tidy(String name) {
		return Inputs.text("A player's name", name, LONGEST_NAME);
	}

	public List<String> names() {
		return players.stream().map(Player::name).filter(name -> !name.isEmpty()).toList();
	}

	public Optional<Player> find(UUID id) {
		return players.stream().filter(player -> player.id().equals(id)).findFirst();
	}

	/** Those of this party who are not in the next one. */
	public List<Player> missingIn(Party next) {
		return players.stream().filter(player -> next.find(player.id()).isEmpty()).toList();
	}

	Party withPortrait(UUID id, UUID picture) {
		return new Party(players.stream().map(player -> player.id().equals(id) ? player.withPortrait(picture) : player).toList());
	}
}
