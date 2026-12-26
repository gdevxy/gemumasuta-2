package ch.gdevxy.gemumasuta.world.application;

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
import java.util.function.UnaryOperator;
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
	private final ApplicationEventPublisher events;

	public PersonView add(GmId gm, CampaignId id, Profile profile) {
		return add(gm, id, UUID.randomUUID(), profile);
	}

	PersonView add(GmId gm, CampaignId id, UUID person, Profile profile) {
		var campaign = finder.toChange(gm, id);
		campaign.checkRoomForPeople(people.all(campaign).size() + 1);
		return Views.of(add(campaign, person, profile));
	}

	public PersonView revise(GmId gm, CampaignId id, UUID person, Profile profile, long readVersion) {
		var campaign = finder.toChange(gm, id);
		return change(campaign, person, found -> found.revise(withCheckedSheet(campaign.game(), profile), readVersion));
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

	Person add(Campaign campaign, UUID id, Profile profile) {
		var person = Person.meet(id, withCheckedSheet(campaign.game(), profile));
		people.add(campaign, person);
		return person;
	}

	private PersonView change(Campaign campaign, UUID id, UnaryOperator<Person> change) {
		var changed = change.apply(find(campaign, id));
		people.update(campaign, changed);
		return Views.of(changed);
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
