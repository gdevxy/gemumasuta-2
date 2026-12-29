package ch.gdevxy.gemumasuta.ruleset.adapter.out.resource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;

import ch.gdevxy.gemumasuta.ruleset.Battlefield.AreaKind;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.AreaShape;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Grades;
import ch.gdevxy.gemumasuta.ruleset.domain.Game.Availability;
import ch.gdevxy.gemumasuta.ruleset.domain.Sheet;
import java.io.IOException;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collections;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.DefaultResourceLoader;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

class YamlGamesTest {

	private static final Path KETTLES = Path.of("src/test/resources/test-games/kettles/second-boil.yaml");
	private static final Path HEDGES = Path.of("src/test/resources/graded-games/hedges/first.yaml");

	@Test
	void every_family_has_a_folder_and_every_edition_a_file() {
		var games = RealGames.madeUp();

		assertThat(games).extracting(game -> game.system().key().value()).containsExactly("kettles", "spoons", "whispers");
		assertThat(games).extracting(game -> game.availability()).containsExactly(Availability.OFFERED, Availability.RETIRED, Availability.HIDDEN);
		assertThat(games.getFirst().system().battlefield().areas())
				.containsExactly(new AreaKind("Steam", AreaShape.CONE, 3, 1), new AreaKind("Spill", AreaShape.LINE, 4, 2));
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', textBlock = """
			setting:                         | colour: red\\nsetting:            | colour
			setting:                         | name: Pans\\nsetting:             | name
			position: 1                      |                                   | position
			position: 1                      | position:                         | position
			position: 1                      | position: first                   | position
			setting: People                  | # People                          | setting
			name: Kettles, Second Boil       | name: ' '                         | name is empty
			writing: Write about steam.      | writing: ''                       | guidance for writing is empty
			key: kettles                     | key: Kettles!                     | Not a game key
			OFFERED                          | SOLD                              | SOLD
			least: 0, most: 9                | least: 0                          | "heat" needs a least and a most value
			least: 0, most: 9                | least: 9, most: 0                 | "heat" cannot go from 9 to 0
			least: 0, most: 9                | least: 0, most: 1000              | "heat" cannot go from 0 to 1000
			key: tune, label: Tune           | key: heat, label: Tune            | the sheet has "heat" twice
			', options: [Copper, Tin]'       | ''                                | "metal" needs options
			[Copper, Tin]                    | [Copper, Copper]                  | options of "metal"
			field: heat, whenEmpty: 3, halved | field: cold, whenEmpty: 3, halved | Cracks: the sheet has no "cold"
			field: heat, whenEmpty: 3, halved | field: tune, whenEmpty: 3, halved | Cracks: "tune" is not a number
			{fixed: 1}                       | {atLeast: 1}                      | an amount needs a fixed number
			{fixed: 1}                       | 1d6 + heat                        | dice
			parts: 1, of: 2                  | parts: 3, of: 2                   | nobody is badly hurt from 3 of 2
			whenEmpty: Tin                   | whenEmpty: Gold                   | has no option "Gold"
			text: metal, whenEmpty: Tin      | whenEmpty: Tin                    | "Metal" needs either an amount
			turnOrder: INITIATIVE            | turnOrder: CALLED                 | initiative
			sides: 6                         | sides: 0                          | sides of an initiative die cannot be 0
			size: 3                          | size: 0                           | size of "Steam" cannot be 0
			grounds: [TILE]                  | grounds: []                       | grounds: there is nothing
			enough: 1                        | enough: 2                         | 2 of 1 signs cannot be enough
			Whistle \\d+                      | Whistle (                         | cannot be read
			'  blocks:'                      | '  ownRules: kettles\\n  blocks:'  | either blocks or ownRules
			""")
	void a_broken_file_is_refused_with_its_name_and_the_problem(String right, String wrong, String problem) throws IOException {
		refused(KETTLES, right, wrong, problem);
	}

	@Test
	void a_game_can_have_two_kinds_of_damage() {
		var tracks = RealGames.withTwoKindsOfDamage().fight().combatProfile(new Sheet(Map.of("bark", "1"))).tracks();
		var grades = new Grades("Bruises", "Wounds", true);

		assertThat(tracks).containsExactly(new DamageTrack("skin", "Skin", Collections.nCopies(4, ""), 4, 4, grades, true),
				new DamageTrack("nerve", "Nerve", Collections.nCopies(3, ""), 3, 3, grades, false));
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', textBlock = """
			graver: Wounds                   | graver: Bruises                   | names of the two kinds in Skin
			graver: Wounds                   | graver: ' '                       | names of the two kinds in Skin
			graver: Wounds,                  |                                   | graver
			lighterHalved: true              | halved: true                      | lighterHalved
			field: bark                      | field: moss                       | Skin: the sheet has no "moss"
			'overruledBy: skin}'             | '}\n          decides: false'     | nothing decides who is out
			'- gradedBoxes:'                 | '- steps: {key: a, label: A, steps: [B], badlyHurtFrom: B}\n        gradedBoxes:' | boxes, graded boxes or steps
			""")
	void a_broken_file_with_two_kinds_of_damage_is_refused_as_well(String right, String wrong, String problem) throws IOException {
		refused(HEDGES, right, wrong, problem);
	}

	private static void refused(Path file, String right, String wrong, String problem) throws IOException {
		var valid = Files.readString(file);
		assertThat(valid).contains(right);
		var broken = valid.replaceFirst(Pattern.quote(right), Matcher.quoteReplacement(wrong == null ? "" : wrong.replace("\\n", "\n")));

		assertThatIllegalStateException().isThrownBy(() -> new GameReader().read(new ByteArrayResource(broken.getBytes(StandardCharsets.UTF_8)), "games/kettles/broken.yaml"))
				.withMessageStartingWith("games/kettles/broken.yaml is broken: ").withMessageContaining(problem);
	}

	@Test
	void rules_nobody_wrote_are_refused() throws IOException {
		var valid = Files.readString(KETTLES);
		var broken = valid.substring(0, valid.indexOf("  blocks:")) + "  ownRules: kettles\n\n" + valid.substring(valid.indexOf("scenery:"));

		assertThatIllegalStateException().isThrownBy(() -> new GameReader().read(new ByteArrayResource(broken.getBytes(StandardCharsets.UTF_8)), "broken.yaml"))
				.withMessageContaining("nobody wrote the rules \"kettles\"");
	}

	@Test
	void two_files_cannot_be_the_same_game(@TempDir Path folder) throws IOException {
		for (var family : new String[] {"kettles", "pans"}) {
			Files.createDirectories(folder.resolve("games").resolve(family));
			Files.copy(KETTLES, folder.resolve("games").resolve(family).resolve("first.yaml"));
		}
		var resources = new PathMatchingResourcePatternResolver(new DefaultResourceLoader(new URLClassLoader(new URL[] {folder.toUri().toURL()}, null)));

		assertThatIllegalStateException().isThrownBy(() -> new YamlGames(resources, "games"))
				.withMessageContaining("its key \"kettles\" belongs to games/");
	}

	@Test
	void nobody_starts_without_a_game(@TempDir Path folder) throws IOException {
		Files.createDirectories(folder.resolve("games"));
		var resources = new PathMatchingResourcePatternResolver(new DefaultResourceLoader(new URLClassLoader(new URL[] {folder.toUri().toURL()}, null)));

		assertThatIllegalStateException().isThrownBy(() -> new YamlGames(resources, "games")).withMessage("There are no games in games");
	}
}
