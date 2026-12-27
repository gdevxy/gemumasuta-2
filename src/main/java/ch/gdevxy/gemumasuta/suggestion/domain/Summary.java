package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.time.Instant;
import java.util.List;

/**
 * What a list says about a suggestion, without the text it brings.
 *
 * @param language of a new story, null when nobody chose one, and for whatever belongs to an existing story
 * @param campaign null for a new story
 * @param names what the assistant calls the people and secrets brought along
 * @param about what the changes are about, empty for everything else
 */
public record Summary(SuggestionId id, Kind kind, GameKey game, Language language, CampaignId campaign, String title, String from, Instant at,
		List<String> names, int people, int secrets, int scenes, int changes, List<String> about) {
}
