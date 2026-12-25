package ch.gdevxy.gemumasuta.world;

import java.util.UUID;

/** Announced for a person removed on their own. A removed campaign announces only itself. */
public record PersonRemoved(CampaignId campaignId, UUID personId) {
}
