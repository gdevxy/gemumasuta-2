package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.UUID;

/** @param id a random id, which is also all it takes to see the picture */
public record Picture(UUID id, CampaignId campaign, GmId owner, ImageFormat format) {
}
