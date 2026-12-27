package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;

/** Everything an assistant would change in one story. */
public record Review(List<Wish> wishes, List<Rewording> rewordings) implements Delivery {

	/** @return what each part would become, in the order of the story. Not yet looked at by the world and the script */
	public List<Revision> against(Story story) {
		if (wishes.isEmpty() && rewordings.isEmpty()) {
			throw new InvalidInputException("There is nothing to change. Bring at least one change or rewording");
		}
		var drafts = new LinkedHashMap<UUID, Draft>();
		for (var wish : wishes) {
			var part = find(story, wish.id());
			if (part.target().subject() != wish.subject()) {
				throw new InvalidInputException("%s is the id of %s, not of %s. Put the change where it belongs"
						.formatted(wish.id(), part.target().inWords(), wish.subject().words()));
			}
			drafts.computeIfAbsent(part.target().id(), _ -> new Draft(part, story.known())).rewrite(wish);
		}
		for (var rewording : rewordings) {
			var part = find(story, rewording.id());
			drafts.computeIfAbsent(part.target().id(), _ -> new Draft(part, story.known())).reword(rewording);
		}
		return story.parts().stream().map(part -> drafts.get(part.target().id())).filter(draft -> draft != null).map(Draft::revision).toList();
	}

	private static Part find(Story story, String id) {
		return story.parts().stream().filter(part -> part.target().id().toString().equalsIgnoreCase(id.strip())).findFirst()
				.orElseThrow(() -> new InvalidInputException(("Nothing in this story has the id \"%s\". Take the ids of people and secrets from read_story, "
						+ "and those of sessions and scenes from read_session").formatted(id)));
	}
}
