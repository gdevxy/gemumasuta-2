package ch.gdevxy.gemumasuta.suggestion.application;

import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestions;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Makes a suggestion part of the story: all of it and the suggestion is gone, or nothing happened. */
@Service
@Transactional
@RequiredArgsConstructor
public class Keeping {

	private final Suggestions suggestions;
	private final Worlds worlds;
	private final Scripts scripts;
	private final Fitting fitting;

	/** @param asChanged without what the game master took out. Scenes lose whoever is not there any more */
	public Kept keep(GmId gm, SuggestionId id, Contents asChanged, long readVersion) {
		var suggestion = suggestions.lock(gm, id).orElseThrow(() -> new NotFoundException("Suggestion"));
		suggestion.checkRead(readVersion);
		if (asChanged == null) {
			throw new InvalidInputException("There is nothing to keep");
		}
		var contents = fitting.fit(suggestion.kind(), suggestion.game(), asChanged);
		var kept = add(gm, suggestion, contents);
		suggestions.remove(gm, id);
		return kept;
	}

	private Kept add(GmId gm, Suggestion suggestion, Contents contents) {
		return switch (suggestion.kind()) {
			case STORY -> {
				var story = contents.story();
				var campaign = worlds.create(gm, new NewWorld(suggestion.game(), suggestion.language(), story.title(), story.premise(), story.tone(), List.of(),
						contents.people(), contents.secrets()));
				yield new Kept(campaign, contents.session() == null ? null : addSession(gm, campaign, contents), null, null);
			}
			case SESSION -> {
				addPeopleAndSecrets(gm, suggestion.campaign(), contents);
				yield new Kept(suggestion.campaign(), addSession(gm, suggestion.campaign(), contents), null, null);
			}
			case SCENE -> {
				addPeopleAndSecrets(gm, suggestion.campaign(), contents);
				var scene = scripts.addScene(gm, suggestion.session(), contents.scenes().getFirst());
				yield new Kept(suggestion.campaign(), suggestion.session(), null, scene.id());
			}
			case PERSON -> {
				addPeopleAndSecrets(gm, suggestion.campaign(), contents);
				yield new Kept(suggestion.campaign(), null, contents.people().getFirst().id(), null);
			}
		};
	}

	private void addPeopleAndSecrets(GmId gm, CampaignId campaign, Contents contents) {
		contents.people().forEach(person -> worlds.add(gm, campaign, person));
		contents.secrets().forEach(secret -> worlds.add(gm, campaign, secret));
	}

	private SessionId addSession(GmId gm, CampaignId campaign, Contents contents) {
		var session = contents.session();
		return scripts.create(gm, new NewSession(campaign, session.title(), session.recap(), session.opening(), session.timeline(),
				contents.scenes())).id();
	}

	/**
	 * Where it went.
	 *
	 * @param session the new session, or the one that a scene was added to
	 * @param person the suggested person, not those that something else brought along
	 */
	public record Kept(CampaignId campaign, SessionId session, UUID person, UUID scene) {
	}
}
