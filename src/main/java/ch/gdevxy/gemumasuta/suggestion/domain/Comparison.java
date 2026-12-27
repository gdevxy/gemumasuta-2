package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** The changes of a suggestion beside the story as it is right now, in the order of the story. */
public record Comparison(Story story, List<Standing> standings) {

	static Comparison of(List<Change> changes, Story story) {
		return new Comparison(story, changes.stream()
				.sorted(Comparator.comparingInt((Change change) -> story.placeOf(change.target())).thenComparing(Change::field))
				.map(change -> change.in(story)).toList());
	}

	/** Differs once the game master changed something this is about, so that nothing is replaced that they have not seen. */
	public int seen() {
		return standings.stream().map(standing -> List.of(standing.change().id(), standing.state().name(), standing.now().all())).toList().hashCode();
	}

	/** @return every part that becomes different, with the chosen changes in it and everything else as it is */
	public List<Part> with(Collection<UUID> chosen) {
		var wanted = Set.copyOf(chosen);
		var kept = standings.stream().filter(standing -> wanted.contains(standing.change().id()) && standing.canBeKept()).toList();
		if (kept.isEmpty()) {
			throw new InvalidInputException("Choose at least one change to keep");
		}
		if (kept.size() != wanted.size()) {
			throw new InvalidInputException("One of these changes is not there any more. Look at them again");
		}
		var byPart = kept.stream().collect(Collectors.groupingBy(standing -> standing.target().id()));
		return story.parts().stream().filter(part -> byPart.containsKey(part.target().id())).map(part -> changed(part, byPart.get(part.target().id()))).toList();
	}

	private static Part changed(Part part, List<Standing> standings) {
		var words = new EnumMap<Field, Rows>(Field.class);
		standings.forEach(standing -> {
			var field = standing.change().field();
			words.put(field, standing.over(words.getOrDefault(field, part.words().get(field))));
		});
		return part.with(words);
	}
}
