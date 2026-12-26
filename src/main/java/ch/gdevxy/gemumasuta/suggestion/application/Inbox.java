package ch.gdevxy.gemumasuta.suggestion.application;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestions;
import ch.gdevxy.gemumasuta.suggestion.domain.Summary;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.StoryCard;
import java.util.List;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** What waits for the game master to decide. */
@Service
@Transactional
@RequiredArgsConstructor
public class Inbox {

	private final Suggestions suggestions;
	private final KnownStories stories;
	private final Worlds worlds;

	/** Newest first, without those whose story was removed a moment ago. */
	@Transactional(readOnly = true)
	public List<Card> cards(GmId gm) {
		var titles = worlds.stories(gm).stream().collect(Collectors.toMap(StoryCard::id, StoryCard::title));
		return suggestions.summaries(gm).stream()
				.filter(summary -> summary.campaign() == null || titles.containsKey(summary.campaign()))
				.map(summary -> new Card(summary, summary.campaign() == null ? null : titles.get(summary.campaign())))
				.toList();
	}

	@Transactional(readOnly = true)
	public Suggestion read(GmId gm, SuggestionId id) {
		return suggestions.find(gm, id).orElseThrow(Inbox::notFound);
	}

	@Transactional(readOnly = true)
	public Opened open(GmId gm, SuggestionId id) {
		var suggestion = read(gm, id);
		return new Opened(suggestion, suggestion.isIncomplete(stories.knownTo(gm, suggestion)));
	}

	public void discard(GmId gm, SuggestionId id) {
		if (!suggestions.remove(gm, id)) {
			throw notFound();
		}
	}

	public void removeAll(CampaignId campaign) {
		suggestions.reserve(campaign);
		suggestions.removeAll(campaign);
	}

	public void removeAll(SessionId session) {
		suggestions.removeAll(session);
	}

	private static NotFoundException notFound() {
		return new NotFoundException("Suggestion");
	}

	/** @param story the title of the story it is meant for, null when it is a new one */
	public record Card(Summary summary, String story) {
	}

	/** @param incomplete somebody or something it refers to was removed since, and will be left out */
	public record Opened(Suggestion suggestion, boolean incomplete) {
	}
}
