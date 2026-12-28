package ch.gdevxy.gemumasuta.world;

import java.util.UUID;

/** Announced for a player who left a campaign that goes on. A removed campaign announces only itself. */
public record PlayerRemoved(CampaignId campaignId, UUID playerId) {
}
