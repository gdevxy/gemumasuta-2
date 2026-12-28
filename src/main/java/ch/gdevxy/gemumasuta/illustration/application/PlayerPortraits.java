package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Pictures that game masters bring for their players. Like {@link Portraits}, deliberately not transactional. */
@Service
@RequiredArgsConstructor
public class PlayerPortraits {

	private final Worlds worlds;
	private final UploadedPictures uploaded;
	private final PortraitWall wall;

	public CampaignView upload(GmId gm, CampaignId campaign, UUID player, byte[] content) {
		requirePlayer(worlds.view(gm, campaign).campaign(), player);
		wall.requireRoomForAnother(campaign);
		wall.hang(gm, campaign, player, uploaded.accept(content), picture -> worlds.givePlayerPortrait(gm, campaign, player, picture));
		return worlds.view(gm, campaign).campaign();
	}

	public CampaignView remove(GmId gm, CampaignId campaign, UUID player) {
		wall.takeDown(campaign, player, none -> worlds.givePlayerPortrait(gm, campaign, player, none));
		return worlds.view(gm, campaign).campaign();
	}

	private static void requirePlayer(CampaignView campaign, UUID id) {
		if (campaign.party().stream().noneMatch(player -> player.id().equals(id))) {
			throw new NotFoundException("Player");
		}
	}
}
