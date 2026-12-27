package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.PersonRemoved;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.People;
import ch.gdevxy.gemumasuta.world.domain.Person;
import ch.gdevxy.gemumasuta.world.domain.Profile;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class PeopleService {

	private final People people;
	private final CampaignFinder finder;
	private final Rulesets rulesets;
	private final Sources sources;
	private final ApplicationEventPublisher events;

	/** @param source the page they come from, or null */
	public PersonView add(GmId gm, CampaignId id, Profile profile, Place source) {
		return add(gm, id, UUID.randomUUID(), profile, source);
	}

	PersonView add(GmId gm, CampaignId id, UUID person, Profile profile, Place source) {
		var campaign = finder.toChange(gm, id);
		campaign.checkRoomForPeople(people.all(campaign).size() + 1);
		return sources.view(gm, add(campaign, person, profile, sources.checked(gm, source)));
	}

	/** @param source null leaves it as it is */
	public PersonView revise(GmId gm, CampaignId id, UUID person, Profile profile, Place source, long readVersion) {
		var campaign = finder.toChange(gm, id);
		var revised = find(campaign, person).revise(withCheckedSheet(campaign.game(), profile), sources.checked(gm, source), readVersion);
		people.update(campaign, revised);
		return sources.view(gm, revised);
	}

	public void remove(GmId gm, CampaignId id, UUID person) {
		if (!people.remove(finder.toChange(gm, id), person)) {
			throw notFound();
		}
		events.publishEvent(new PersonRemoved(id, person));
	}

	Optional<UUID> givePortrait(GmId gm, CampaignId id, UUID person, UUID picture) {
		var campaign = finder.toChange(gm, id);
		var found = find(campaign, person);
		people.update(campaign, found.withPortrait(picture));
		return Optional.ofNullable(found.portrait());
	}

	Person add(Campaign campaign, UUID id, Profile profile, Place source) {
		var person = Person.meet(id, withCheckedSheet(campaign.game(), profile), source);
		people.add(campaign, person);
		return person;
	}

	private Person find(Campaign campaign, UUID id) {
		return people.find(campaign, id).orElseThrow(PeopleService::notFound);
	}

	Profile withCheckedSheet(GameKey game, Profile profile) {
		return profile.withSheet(rulesets.check(game, profile.sheet()));
	}

	private static NotFoundException notFound() {
		return new NotFoundException("Person");
	}
}
