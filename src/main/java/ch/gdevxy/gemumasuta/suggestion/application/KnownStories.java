package ch.gdevxy.gemumasuta.suggestion.application;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.suggestion.domain.Known;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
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

	Known knownTo(GmId gm, Suggestion suggestion) {
		return suggestion.campaign() == null ? Known.NOTHING : knownIn(worlds.view(gm, suggestion.campaign()));
	}

	static Known knownIn(WorldView world) {
		return new Known(world.people().stream().map(PersonView::id).collect(Collectors.toSet()),
				world.secrets().stream().map(SecretView::id).collect(Collectors.toSet()));
	}
}
