package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.FactView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.PlayerView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.Fact;
import ch.gdevxy.gemumasuta.world.domain.Person;
import ch.gdevxy.gemumasuta.world.domain.Secret;

final class Views {

	private Views() {
	}

	static CampaignView of(Campaign campaign) {
		var details = campaign.details();
		return new CampaignView(campaign.id(), campaign.game(), details.language(), details.title(), details.premise(), details.tone(),
				details.party().players().stream().map(player -> new PlayerView(player.id(), player.name(), player.portrait())).toList(),
				details.music(), campaign.version());
	}

	static PersonView of(Person person, PageRef source) {
		var profile = person.profile();
		return new PersonView(person.id(), profile.name(), profile.role(), profile.group(), profile.wants(),
				profile.fears(), profile.look(), profile.voice(), profile.hello(), profile.ask(), profile.push(),
				profile.never(), profile.sheet(), profile.skills(), profile.attacks(), profile.gear(), person.portrait(), source, person.version());
	}

	static SecretView of(Secret secret) {
		return new SecretView(secret.id(), secret.text());
	}

	static FactView of(Fact fact) {
		return new FactView(fact.id(), fact.text(), fact.origin());
	}
}
