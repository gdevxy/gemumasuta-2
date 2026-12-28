package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.domain.PortraitDescription;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Deliberately not transactional: painting takes many seconds, redrawing can wait for others, and neither may hold a database connection. */
@Service
@RequiredArgsConstructor
public class Portraits {

	private final Worlds worlds;
	private final Rulesets rulesets;
	private final Studio studio;
	private final UploadedPictures uploaded;
	private final Gallery gallery;
	private final PortraitWall wall;

	public PersonView paint(GmId gm, CampaignId campaign, UUID personId) {
		var description = describe(gm, campaign, personId);
		gallery.requireRoomToPaint(gm);
		return portray(gm, campaign, personId, studio.paint(gm, description));
	}

	/** Takes a portrait that was made elsewhere. */
	public PersonView upload(GmId gm, CampaignId campaign, UUID personId, byte[] content) {
		person(worlds.view(gm, campaign), personId);
		wall.requireRoomForAnother(campaign);
		return portray(gm, campaign, personId, uploaded.accept(content));
	}

	/** @return what the painter is told about this person */
	public String describe(GmId gm, CampaignId campaign, UUID personId) {
		var world = worlds.view(gm, campaign);
		return PortraitDescription.of(person(world, personId), rulesets.get(world.campaign().game()));
	}

	public PersonView remove(GmId gm, CampaignId campaign, UUID personId) {
		wall.takeDown(campaign, personId, none -> worlds.givePortrait(gm, campaign, personId, none));
		return person(worlds.view(gm, campaign), personId);
	}

	private PersonView portray(GmId gm, CampaignId campaign, UUID personId, Painting painting) {
		wall.hang(gm, campaign, personId, painting, picture -> worlds.givePortrait(gm, campaign, personId, picture));
		return person(worlds.view(gm, campaign), personId);
	}

	private static PersonView person(WorldView world, UUID id) {
		return world.people().stream().filter(person -> person.id().equals(id)).findFirst()
				.orElseThrow(() -> new NotFoundException("Person"));
	}
}
