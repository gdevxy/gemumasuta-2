package ch.gdevxy.gemumasuta.illustration.application;

import ch.gdevxy.gemumasuta.illustration.domain.Picture;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitDescription;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Deliberately not transactional: painting takes many seconds, redrawing can wait for others, and neither may hold a database connection. */
@Service
@RequiredArgsConstructor
public class Portraits {

	private static final int MOST_PER_CAMPAIGN = 500;

	private final Worlds worlds;
	private final Rulesets rulesets;
	private final Studio studio;
	private final UploadedPictures uploaded;
	private final Gallery gallery;

	/** @param wanted who paints, or null for the game master's own choice */
	public PersonView paint(GmId gm, CampaignId campaign, UUID personId, AiProvider wanted) {
		var description = describe(gm, campaign, personId);
		return portray(gm, campaign, personId, studio.paint(gm, wanted, description));
	}

	/** Takes a portrait that was made elsewhere. */
	public PersonView upload(GmId gm, CampaignId campaign, UUID personId, byte[] content) {
		person(worlds.view(gm, campaign), personId);
		if (gallery.peopleOf(campaign) >= MOST_PER_CAMPAIGN) {
			throw new InvalidInputException("This story already has %d pictures of people. Remove some, or try again tomorrow.".formatted(MOST_PER_CAMPAIGN));
		}
		return portray(gm, campaign, personId, uploaded.accept(content));
	}

	/** @return what the painter is told about this person */
	public String describe(GmId gm, CampaignId campaign, UUID personId) {
		var world = worlds.view(gm, campaign);
		return PortraitDescription.of(person(world, personId), rulesets.get(world.campaign().game()));
	}

	public PersonView remove(GmId gm, CampaignId campaign, UUID personId) {
		worlds.givePortrait(gm, campaign, personId, null).ifPresent(gallery::replace);
		gallery.clearReplaced(campaign, personId);
		return person(worlds.view(gm, campaign), personId);
	}

	private PersonView portray(GmId gm, CampaignId campaign, UUID personId, Painting painting) {
		give(gallery.hang(gm, campaign, personId, painting)).ifPresent(gallery::replace);
		return person(worlds.view(gm, campaign), personId);
	}

	private Optional<UUID> give(Picture picture) {
		try {
			return worlds.givePortrait(picture.owner(), picture.campaign(), picture.person(), picture.id());
		} catch (RuntimeException e) {
			gallery.remove(picture);
			throw e;
		}
	}

	private static PersonView person(WorldView world, UUID id) {
		return world.people().stream().filter(person -> person.id().equals(id)).findFirst()
				.orElseThrow(() -> new NotFoundException("Person"));
	}
}
