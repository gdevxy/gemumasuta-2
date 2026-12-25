package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.People;
import ch.gdevxy.gemumasuta.world.domain.Person;
import ch.gdevxy.gemumasuta.world.domain.Profile;
import java.util.UUID;
import java.util.function.UnaryOperator;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class PeopleService {

	private final People people;
	private final CampaignFinder finder;
	private final Rulesets rulesets;

	public PersonView add(GmId gm, CampaignId id, Profile profile) {
		var campaign = finder.toChange(gm, id);
		campaign.checkRoomForPeople(people.all(campaign).size() + 1);
		return Views.of(add(campaign, UUID.randomUUID(), profile));
	}

	public PersonView revise(GmId gm, CampaignId id, UUID person, Profile profile, long readVersion) {
		var campaign = finder.toChange(gm, id);
		return change(campaign, person, found -> found.revise(withCheckedSheet(campaign, profile), readVersion));
	}

	public void remove(GmId gm, CampaignId id, UUID person) {
		if (!people.remove(finder.toChange(gm, id), person)) {
			throw notFound();
		}
	}

	void givePortrait(GmId gm, CampaignId id, UUID person, UUID picture) {
		change(finder.toChange(gm, id), person, found -> found.withPortrait(picture));
	}

	Person add(Campaign campaign, UUID id, Profile profile) {
		var person = Person.meet(id, withCheckedSheet(campaign, profile));
		people.add(campaign, person);
		return person;
	}

	private PersonView change(Campaign campaign, UUID id, UnaryOperator<Person> change) {
		var changed = change.apply(people.find(campaign, id).orElseThrow(PeopleService::notFound));
		people.update(campaign, changed);
		return Views.of(changed);
	}

	private Profile withCheckedSheet(Campaign campaign, Profile profile) {
		return profile.withSheet(rulesets.check(campaign.game(), profile.sheet()));
	}

	private static NotFoundException notFound() {
		return new NotFoundException("Person");
	}
}
