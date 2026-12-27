package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * A story as it is right now.
 *
 * @param parts everything in it that can be changed, in the order in which it is read
 */
public record Story(List<Part> parts, Known known) {

	public static Story of(WorldView world, Known known, List<SessionView> sessions) {
		var campaign = world.campaign();
		var head = part(Target.called(campaign.title(), Subject.STORY, campaign.id().value(), null), null, campaign.version())
				.with(new StoryHead(campaign.title(), campaign.premise(), campaign.tone()));
		var people = world.people().stream().map(person ->
				part(Target.called(person.name(), Subject.PERSON, person.id(), null), null, person.version()).with(NewPerson.of(person)));
		var secrets = world.secrets().stream().map(secret ->
				part(Target.called(secret.text(), Subject.SECRET, secret.id(), null), null, 0).with(secret));
		return new Story(Stream.of(Stream.of(head), people, secrets, sessions.stream().flatMap(Story::partsOf)).flatMap(parts -> parts).toList(), known);
	}

	/** Only what is said in the world, without its sessions. */
	public static Story of(WorldView world) {
		return of(world, Known.NOTHING, List.of());
	}

	/** Only one session and its scenes. */
	public static Story of(SessionView session) {
		return new Story(partsOf(session).toList(), Known.NOTHING);
	}

	/** @param id of something that is in it */
	public String readAs(UUID id) {
		return find(id).orElseThrow().readAs();
	}

	Optional<Part> find(UUID id) {
		return parts.stream().filter(part -> part.target().id().equals(id)).findFirst();
	}

	/** Whatever is gone comes last. */
	int placeOf(Target target) {
		return parts.stream().map(part -> part.target().id()).toList().indexOf(target.id()) & Integer.MAX_VALUE;
	}

	private static Stream<Part> partsOf(SessionView session) {
		var head = part(Target.called(session.title(), Subject.SESSION, session.id().value(), null), null, session.version())
				.with(new SessionHead(session.title(), session.recap(), session.opening(), session.timeline()));
		return Stream.concat(Stream.of(head), session.scenes().stream().map(scene ->
				part(Target.called(scene.name(), Subject.SCENE, scene.id(), session.id()), scene.fight(), scene.version()).with(NewScene.of(scene))));
	}

	private static Part part(Target target, FightView fight, long version) {
		return new Part(target, Map.of(), fight, version);
	}
}
