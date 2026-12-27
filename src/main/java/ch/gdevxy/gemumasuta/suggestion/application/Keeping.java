package ch.gdevxy.gemumasuta.suggestion.application;

import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.suggestion.domain.Comparison;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Part;
import ch.gdevxy.gemumasuta.suggestion.domain.Subject;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestions;
import ch.gdevxy.gemumasuta.suggestion.domain.Target;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import java.util.List;
import java.util.Optional;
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
	private final KnownStories stories;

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

	/**
	 * Writes the chosen changes into the story as it is now, so that nothing else in it is touched.
	 *
	 * @param seen {@link Comparison#seen()} of what the game master looked at when they chose
	 */
	public Kept keepChanges(GmId gm, SuggestionId id, List<UUID> chosen, int seen) {
		var suggestion = suggestions.lock(gm, id).orElseThrow(() -> new NotFoundException("Suggestion"));
		if (suggestion.kind() != Kind.CHANGES) {
			throw new InvalidInputException("This brings something new. There are no changes to choose from");
		}
		var comparison = suggestion.comparedWith(stories.whole(gm, suggestion.campaign()));
		if (comparison.seen() != seen) {
			throw new StaleVersionException("The story");
		}
		var parts = comparison.with(chosen);
		parts.forEach(part -> Fitting.part(part.target().inWords(), () -> rewrite(gm, suggestion.campaign(), part)));
		suggestions.remove(gm, id);
		return Kept.of(suggestion.campaign(), parts.stream().map(Part::target).toList());
	}

	private Object rewrite(GmId gm, CampaignId campaign, Part part) {
		var target = part.target();
		return switch (target.subject()) {
			case STORY -> {
				var story = part.toStory();
				yield worlds.revise(gm, campaign, story.title(), story.premise(), story.tone(), part.version());
			}
			case PERSON -> worlds.revise(gm, campaign, part.toPerson(), part.version());
			case SECRET -> worlds.revise(gm, campaign, part.toSecret());
			case SESSION -> {
				var session = part.toSession();
				yield scripts.rewrite(gm, new SessionId(target.id()), new NewSession(campaign, session.title(), session.recap(), session.opening(),
						session.timeline(), List.of()), part.version());
			}
			case SCENE -> scripts.rewriteScene(gm, target.session(), target.id(), part.toScene(), part.version());
		};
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
			case CHANGES -> throw new IllegalStateException("Changes are kept by choosing among them");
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
	 * @param session the new session, the one that a scene was added to, or the only one that was changed
	 * @param person the suggested person, not those that something else brought along, or the only one that was changed
	 */
	public record Kept(CampaignId campaign, SessionId session, UUID person, UUID scene) {

		/** Leads to the only thing that was changed, or to the closest place that has all of them. */
		private static Kept of(CampaignId campaign, List<Target> changed) {
			var only = changed.size() == 1 ? changed.getFirst() : null;
			if (only != null && only.subject() == Subject.PERSON) {
				return new Kept(campaign, null, only.id(), null);
			}
			if (only != null && only.subject() == Subject.SCENE) {
				return new Kept(campaign, only.session(), null, only.id());
			}
			var sessions = changed.stream().map(Kept::sessionOf).distinct().toList();
			return new Kept(campaign, sessions.size() == 1 ? sessions.getFirst().orElse(null) : null, null, null);
		}

		private static Optional<SessionId> sessionOf(Target target) {
			return target.subject() == Subject.SESSION ? Optional.of(new SessionId(target.id())) : Optional.ofNullable(target.session());
		}
	}
}
