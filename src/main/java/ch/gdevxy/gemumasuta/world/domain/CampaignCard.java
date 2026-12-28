package ch.gdevxy.gemumasuta.world.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.CampaignId;

/** @param people how many people the campaign has */
public record CampaignCard(CampaignId id, GameKey game, Language language, String title, String premise, int people, boolean pinned) {
}
