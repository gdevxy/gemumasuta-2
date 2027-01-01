package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.CampaignDetails;
import ch.gdevxy.gemumasuta.world.domain.Campaigns;
import ch.gdevxy.gemumasuta.world.domain.Facts;
import ch.gdevxy.gemumasuta.world.domain.Party;
import ch.gdevxy.gemumasuta.world.domain.People;
import ch.gdevxy.gemumasuta.world.domain.Profile;
import ch.gdevxy.gemumasuta.world.domain.Secret;
import ch.gdevxy.gemumasuta.world.domain.Secrets;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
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
	private final CampaignService campaignService;
	private final PeopleService peopleService;
	private final SecretService secretService;
	private final FactService factService;
	private final Rulesets rulesets;
	private final Sources sources;

	@Override
	@Transactional(readOnly = true)
	public List<StoryCard> stories(GmId gm) {
		return campaigns.cards(gm).stream()
				.map(card -> new StoryCard(card.id(), card.game(), card.language(), card.title(), card.premise()))
				.toList();
	}

	@Override
	@Transactional(readOnly = true)
	public WorldView view(GmId gm, CampaignId id) {
		var campaign = finder.toRead(gm, id);
		return new WorldView(Views.of(campaign),
				sources.views(gm, people.all(campaign)),
				secrets.all(campaign).stream().map(Views::of).toList(),
				facts.all(campaign).stream().map(Views::of).toList());
	}

	@Override
	public CampaignId create(GmId gm, NewWorld world) {
		checkRoomForAnother(gm);
		var campaign = Campaign.begin(gm, rulesets.offered(chosen(world.game())).key(), details(world));
		campaigns.add(campaign);
		addPeople(campaign, people(world));
		addSecrets(campaign, secrets(world));
		return campaign.id();
	}

	@Override
	public PersonView add(GmId gm, CampaignId campaign, NewPerson person) {
		return peopleService.add(gm, campaign, given(person.id()), profile(person), null);
	}

	@Override
	public SecretView add(GmId gm, CampaignId campaign, SecretView secret) {
		return secretService.add(gm, campaign, given(secret.id()), secret.text());
	}

	@Override
	public CampaignView revise(GmId gm, CampaignId id, String title, String premise, String tone, long readVersion) {
		var campaign = finder.toChange(gm, id);
		var revised = campaign.revise(campaign.game(), CampaignDetails.written(title, premise, tone, campaign.details().party(), null), readVersion);
		campaigns.update(revised);
		return Views.of(revised);
	}

	@Override
	public PersonView revise(GmId gm, CampaignId campaign, NewPerson person, long readVersion) {
		return peopleService.revise(gm, campaign, given(person.id()), profile(person), null, readVersion);
	}

	@Override
	public SecretView revise(GmId gm, CampaignId campaign, SecretView secret) {
		return secretService.rewrite(gm, campaign, given(secret.id()), secret.text());
	}

	@Override
	@Transactional(propagation = Propagation.SUPPORTS)
	public NewWorld check(NewWorld world) {
		var game = supported(world.game());
		var details = details(world);
		return new NewWorld(game, details.language(), details.title(), details.premise(), details.tone(), details.party().names(),
				people(world).stream().map(person -> check(game, person)).toList(),
				secrets(world).stream().map(this::check).toList());
	}

	@Override
	@Transactional(propagation = Propagation.SUPPORTS)
	public NewPerson check(GameKey game, NewPerson person) {
		var tidy = peopleService.withCheckedSheet(supported(game), profile(person));
		return new NewPerson(given(person.id()), tidy.name(), tidy.role(), tidy.group(), tidy.wants(), tidy.fears(), tidy.look(),
				tidy.voice(), tidy.hello(), tidy.ask(), tidy.push(), tidy.never(), tidy.sheet(), tidy.skills(), tidy.attacks(), tidy.gear());
	}

	@Override
	@Transactional(propagation = Propagation.SUPPORTS)
	public SecretView check(SecretView secret) {
		return Views.of(Secret.written(given(secret.id()), secret.text()));
	}

	@Override
	@Transactional(readOnly = true)
	public void checkRoomForAnother(GmId gm) {
		Campaign.checkRoomForAnother(campaigns.count(gm));
	}

	@Override
	@Transactional(readOnly = true)
	public void checkRoom(GmId gm, CampaignId id, int morePeople, int moreSecrets) {
		var campaign = finder.toRead(gm, id);
		campaign.checkRoomForPeople(people.all(campaign).size() + morePeople);
		campaign.checkRoomForSecrets(secrets.all(campaign).size() + moreSecrets);
	}

	@Override
	public void remember(GmId gm, CampaignId campaign, String fact, Origin origin) {
		factService.remember(gm, campaign, fact, origin);
	}

	@Override
	public Optional<UUID> givePortrait(GmId gm, CampaignId campaign, UUID person, UUID picture) {
		return peopleService.givePortrait(gm, campaign, person, picture);
	}

	@Override
	public Optional<UUID> givePlayerPortrait(GmId gm, CampaignId campaign, UUID player, UUID picture) {
		return campaignService.givePlayerPortrait(gm, campaign, player, picture);
	}

	@Override
	@Transactional(readOnly = true)
	public Set<UUID> portraitsInUse(Collection<UUID> pictures) {
		var used = new HashSet<>(people.portraitsAmong(pictures));
		used.addAll(campaigns.portraitsAmong(pictures));
		return used;
	}

	private static CampaignDetails details(NewWorld world) {
		return CampaignDetails.written(world.title(), world.premise(), world.tone(), Party.called(world.players()), world.language());
	}

	private static List<NewPerson> people(NewWorld world) {
		return Inputs.list("People", world.people(), Campaign.MOST_PEOPLE);
	}

	private static List<SecretView> secrets(NewWorld world) {
		return Inputs.list("Secrets", world.secrets(), Campaign.MOST_SECRETS);
	}

	private GameKey supported(GameKey game) {
		return rulesets.get(chosen(game)).key();
	}

	private static GameKey chosen(GameKey game) {
		if (game == null) {
			throw new InvalidInputException("Choose a game first");
		}
		return game;
	}

	private void addPeople(Campaign campaign, List<NewPerson> newPeople) {
		newPeople.forEach(person -> peopleService.add(campaign, given(person.id()), profile(person), null));
	}

	private void addSecrets(Campaign campaign, List<SecretView> newSecrets) {
		newSecrets.forEach(secret -> secrets.add(campaign, Secret.written(given(secret.id()), secret.text())));
	}

	private static UUID given(UUID id) {
		if (id == null) {
			throw new InvalidInputException("Every person and secret needs an id");
		}
		return id;
	}

	private static Profile profile(NewPerson person) {
		return Profile.written(person.name(), person.role(), person.group(), person.wants(), person.fears(), person.look(),
				person.voice(), person.hello(), person.ask(), person.push(), person.never(), person.sheet(),
				person.skills(), person.attacks(), person.gear());
	}
}
