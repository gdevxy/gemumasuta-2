package ch.gdevxy.gemumasuta.suggestion.application;

import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.suggestion.domain.Known;
import ch.gdevxy.gemumasuta.suggestion.domain.Story;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class KnownStories {

	private final Worlds worlds;
	private final Scripts scripts;

	Known knownTo(GmId gm, Suggestion suggestion) {
		return suggestion.campaign() == null ? Known.NOTHING : knownIn(worlds.view(gm, suggestion.campaign()));
	}

	/** With every session, to compare changes with. */
	Story whole(GmId gm, CampaignId campaign) {
		return whole(gm, worlds.view(gm, campaign));
	}

	Story whole(GmId gm, WorldView world) {
		return Story.of(world, knownIn(world), scripts.all(gm, world.campaign().id()));
	}

	static Known knownIn(WorldView world) {
		return new Known(world.people().stream().map(PersonView::id).collect(Collectors.toSet()),
				world.secrets().stream().map(SecretView::id).collect(Collectors.toSet()));
	}
}
