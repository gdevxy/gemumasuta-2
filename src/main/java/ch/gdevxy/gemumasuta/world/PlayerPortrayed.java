package ch.gdevxy.gemumasuta.world;

import java.util.UUID;

/** Announced when a player got another portrait, or lost theirs. */
public record PlayerPortrayed(CampaignId campaignId, UUID playerId) {
}
