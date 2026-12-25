package ch.gdevxy.gemumasuta.world;

import com.fasterxml.jackson.annotation.JsonValue;
import java.util.UUID;

public record CampaignId(@JsonValue UUID value) {

	public static CampaignId random() {
		return new CampaignId(UUID.randomUUID());
	}
}
