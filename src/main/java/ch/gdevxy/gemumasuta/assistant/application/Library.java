package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.play.Evenings;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Collects everything the other contexts know about a story. */
@Component
@RequiredArgsConstructor
class Library {

	private final Rulesets rulesets;
	private final Worlds worlds;
	private final Scripts scripts;
	private final Evenings evenings;

	Story campaign(GmId gm, CampaignId id) {
		WorldView world = worlds.view(gm, id);
		return new Story(rulesets.get(world.campaign().game()), world, Optional.empty(), Optional.empty(), evenings.learned(gm, id));
	}

	Story session(GmId gm, SessionId id) {
		SessionView session = scripts.view(gm, id);
		WorldView world = worlds.view(gm, session.campaignId());
		return new Story(rulesets.get(world.campaign().game()), world, Optional.of(session), evenings.of(gm, id),
				evenings.learned(gm, session.campaignId()));
	}
}
