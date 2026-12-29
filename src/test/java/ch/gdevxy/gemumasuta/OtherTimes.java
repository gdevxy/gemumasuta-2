package ch.gdevxy.gemumasuta;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import ch.gdevxy.gemumasuta.ruleset.domain.Games;
import ch.gdevxy.gemumasuta.samples.domain.Stories;
import ch.gdevxy.gemumasuta.samples.domain.Story;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** A server that also has made-up games: Kettles is offered, Spoons is retired and Whispers is hidden. The last two have a story each. */
@TestConfiguration
class OtherTimes {

	static final GameKey RETIRED = new GameKey("spoons");
	static final String RETIRED_STORY = "the-last-spoon";
	static final GameKey HIDDEN = new GameKey("whispers");
	static final String HIDDEN_STORY = "a-quiet-word";

	@Bean
	@Primary
	Games gamesOfOtherTimes() {
		var games = Stream.concat(RealGames.all().stream(), RealGames.madeUp().stream()).toList();
		return () -> games;
	}

	@Bean
	@Primary
	Stories storiesOfOtherTimes(@Qualifier("jsonStories") Stories real) {
		var pattern = real.all().getFirst();
		var stories = Stream.concat(real.all().stream(), Stream.of(retold(pattern, RETIRED_STORY, RETIRED), retold(pattern, HIDDEN_STORY, HIDDEN))).toList();
		return () -> stories;
	}

	/** The same story in another game, where nobody has a sheet yet. */
	private static Story retold(Story story, String key, GameKey game) {
		var told = story.campaign();
		var people = told.people().stream().map(OtherTimes::withoutSheet).toList();
		return new Story(key, game, story.line(), new Story.Campaign(told.title(), told.premise(), told.tone(), told.players(), people, told.secrets()), story.session());
	}

	private static Story.Person withoutSheet(Story.Person person) {
		return new Story.Person(person.id(), person.name(), person.role(), person.group(), person.wants(), person.fears(), person.look(), person.voice(),
				person.hello(), person.ask(), person.push(), person.never(), Map.of(), List.of(), List.of(), person.gear());
	}
}
