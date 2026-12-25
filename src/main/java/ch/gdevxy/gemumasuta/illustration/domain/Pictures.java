package ch.gdevxy.gemumasuta.illustration.domain;

import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface Pictures {

	Optional<Picture> find(UUID id);

	List<Picture> ofCampaign(CampaignId campaign);

	void add(Picture picture);

	void remove(Picture picture);
}
