package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.CampaignId;

/**
 * What a suggestion is, and where it would go.
 *
 * @param language of a new story, null when the assistant did not say. Every other suggestion follows its story
 * @param campaign null for a new story
 * @param session null unless a scene is meant for it
 */
public record Meant(Kind kind, GameKey game, Language language, CampaignId campaign, SessionId session) {
}
