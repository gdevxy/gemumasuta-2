package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.UUID;

/**
 * @param id a random id, which is also all it takes to see the picture
 * @param person who it shows, or null for a picture of a place
 */
public record Picture(UUID id, CampaignId campaign, UUID person, GmId owner, ImageFormat format) {
}
