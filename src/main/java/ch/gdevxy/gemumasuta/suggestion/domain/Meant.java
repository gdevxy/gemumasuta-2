package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.world.CampaignId;

/**
 * What a suggestion is, and where it would go.
 *
 * @param campaign null for a new story
 * @param session null unless a scene is meant for it
 */
public record Meant(Kind kind, GameKey game, CampaignId campaign, SessionId session) {
}
