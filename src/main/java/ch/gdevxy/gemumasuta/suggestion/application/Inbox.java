package ch.gdevxy.gemumasuta.suggestion.application;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.suggestion.domain.Comparison;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Known;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestions;
import ch.gdevxy.gemumasuta.suggestion.domain.Summary;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.StoryCard;
import java.util.List;
import java.util.function.Function;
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
	private final Worlds worlds;
	private final KnownStories stories;

	/** Newest first, without those whose story was removed a moment ago. */
	@Transactional(readOnly = true)
	public List<Card> cards(GmId gm) {
		var stories = worlds.stories(gm).stream().collect(Collectors.toMap(StoryCard::id, Function.identity()));
		return suggestions.summaries(gm).stream()
				.filter(summary -> summary.campaign() == null || stories.containsKey(summary.campaign()))
				.map(summary -> summary.campaign() == null ? Card.ofNew(summary) : Card.in(stories.get(summary.campaign()), summary))
				.toList();
	}

	@Transactional(readOnly = true)
	public Suggestion read(GmId gm, SuggestionId id) {
		return suggestions.find(gm, id).orElseThrow(Inbox::notFound);
	}

	@Transactional(readOnly = true)
	public Opened open(GmId gm, SuggestionId id) {
		var suggestion = read(gm, id);
		if (suggestion.campaign() == null) {
			return new Opened(suggestion, suggestion.language(), suggestion.isIncomplete(Known.NOTHING), null);
		}
		var story = worlds.view(gm, suggestion.campaign());
		return new Opened(suggestion, story.campaign().language(), suggestion.isIncomplete(KnownStories.knownIn(story)),
				suggestion.kind() == Kind.CHANGES ? suggestion.comparedWith(stories.whole(gm, story)) : null);
	}

	public void discard(GmId gm, SuggestionId id) {
		if (!suggestions.remove(gm, id)) {
			throw notFound();
		}
	}

	public void removeAll(GmId gm) {
		suggestions.reserve(gm);
		suggestions.removeAll(gm);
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

	/**
	 * @param story the title of the story it is meant for, null when it is a new one
	 * @param language of that story or the new one, null when nobody chose one
	 */
	public record Card(Summary summary, String story, Language language) {

		private static Card ofNew(Summary summary) {
			return new Card(summary, null, summary.language());
		}

		private static Card in(StoryCard story, Summary summary) {
			return new Card(summary, story.title(), story.language());
		}
	}

	/**
	 * @param language of its story, null when nobody chose one
	 * @param incomplete somebody or something it refers to was removed since, and will be left out
	 * @param comparison of changes with the story right now, null for everything else
	 */
	public record Opened(Suggestion suggestion, Language language, boolean incomplete, Comparison comparison) {
	}
}
