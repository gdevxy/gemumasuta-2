package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.CampaignDetails;
import ch.gdevxy.gemumasuta.world.domain.Campaigns;
import ch.gdevxy.gemumasuta.world.domain.Facts;
import ch.gdevxy.gemumasuta.world.domain.People;
import ch.gdevxy.gemumasuta.world.domain.Profile;
import ch.gdevxy.gemumasuta.world.domain.Secret;
import ch.gdevxy.gemumasuta.world.domain.Secrets;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
class WorldService implements Worlds {

	private final Campaigns campaigns;
	private final People people;
	private final Secrets secrets;
	private final Facts facts;
	private final CampaignFinder finder;
	private final PeopleService peopleService;
	private final FactService factService;
	private final Rulesets rulesets;

	@Override
	@Transactional(readOnly = true)
	public WorldView view(GmId gm, CampaignId id) {
		var campaign = finder.toRead(gm, id);
		return new WorldView(Views.of(campaign),
				people.all(campaign).stream().map(Views::of).toList(),
				secrets.all(campaign).stream().map(Views::of).toList(),
				facts.all(campaign).stream().map(Views::of).toList());
	}

	@Override
	public CampaignId create(GmId gm, NewWorld world) {
		Campaign.checkRoomForAnother(campaigns.count(gm));
		var campaign = Campaign.begin(gm, supported(world.game()),
				CampaignDetails.written(world.title(), world.premise(), world.tone(), world.players()));
		campaigns.add(campaign);
		addPeople(campaign, Inputs.list("People", world.people(), Campaign.MOST_PEOPLE));
		addSecrets(campaign, Inputs.list("Secrets", world.secrets(), Campaign.MOST_SECRETS));
		return campaign.id();
	}

	@Override
	public void remember(GmId gm, CampaignId campaign, String fact, Origin origin) {
		factService.remember(gm, campaign, fact, origin);
	}

	@Override
	public Optional<UUID> givePortrait(GmId gm, CampaignId campaign, UUID person, UUID picture) {
		return peopleService.givePortrait(gm, campaign, person, picture);
	}

	private GameKey supported(GameKey game) {
		if (game == null) {
			throw new InvalidInputException("Choose a game first");
		}
		return rulesets.get(game).key();
	}

	private void addPeople(Campaign campaign, List<NewPerson> newPeople) {
		newPeople.forEach(person -> peopleService.add(campaign, given(person.id()), profile(person)));
	}

	private void addSecrets(Campaign campaign, List<SecretView> newSecrets) {
		newSecrets.forEach(secret -> secrets.add(campaign, Secret.written(given(secret.id()), secret.text())));
	}

	private static UUID given(UUID id) {
		if (id == null) {
			throw new InvalidInputException("Every person and secret of a new campaign needs an id");
		}
		return id;
	}

	private static Profile profile(NewPerson person) {
		return Profile.written(person.name(), person.role(), person.group(), person.wants(), person.fears(), person.look(),
				person.voice(), person.hello(), person.ask(), person.push(), person.never(), person.sheet(),
				person.skills(), person.attacks(), person.gear());
	}
}
