package ch.gdevxy.gemumasuta.suggestion.application;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import java.util.List;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.function.UnaryOperator;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Refuses what the world and the script would refuse, and says which part it is about. */
@Component
@RequiredArgsConstructor
class Fitting {

	private static final int LONGEST_NAME = 200;

	private final Worlds worlds;
	private final Scripts scripts;

	/** @return the contents as they would be kept */
	Contents fit(Kind kind, GameKey game, Contents contents) {
		contents.check(kind);
		return new Contents(
				contents.story() == null ? null : fit(game, contents.story()),
				each("Person", contents.people(), NewPerson::name, person -> worlds.check(game, person)),
				each("Secret", contents.secrets(), _ -> null, worlds::check),
				contents.session() == null ? null : fit(contents.session()),
				each("Scene", contents.scenes(), NewScene::name, scripts::check));
	}

	private StoryHead fit(GameKey game, StoryHead story) {
		return part("The story", () -> {
			var tidy = worlds.check(new NewWorld(game, null, story.title(), story.premise(), story.tone(), List.of(), List.of(), List.of()));
			return new StoryHead(tidy.title(), tidy.premise(), tidy.tone());
		});
	}

	private SessionHead fit(SessionHead session) {
		return part("The session", () -> {
			var tidy = scripts.check(new NewSession(null, session.title(), session.recap(), session.opening(), session.timeline(), List.of()));
			return new SessionHead(tidy.title(), tidy.recap(), tidy.opening(), tidy.timeline());
		});
	}

	private static <T> List<T> each(String what, List<T> parts, Function<T, String> name, UnaryOperator<T> fit) {
		return IntStream.range(0, parts.size())
				.mapToObj(i -> part(called(what, i + 1, name.apply(parts.get(i))), () -> fit.apply(parts.get(i))))
				.toList();
	}

	private static String called(String what, int number, String name) {
		return name == null || name.isBlank() || name.length() > LONGEST_NAME ? what + " " + number : "%s \"%s\"".formatted(what, name.strip());
	}

	private static <T> T part(String what, Supplier<T> fit) {
		try {
			return fit.get();
		} catch (InvalidInputException e) {
			throw new InvalidInputException(what + ": " + e.getMessage());
		}
	}
}
