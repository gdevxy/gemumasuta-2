package ch.gdevxy.gemumasuta.ruleset.adapter.out.resource;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.FieldKind;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetSection;
import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import ch.gdevxy.gemumasuta.ruleset.domain.Sheet;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Thing;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

class EveryGameTest {

	private static final int SHORTEST_GUIDANCE = 400;
	private static final int LONGEST_GUIDANCE = 3_000;
	private static final int LONGEST_LABEL = 40;

	static List<Game> games() {
		return RealGames.all();
	}

	@ParameterizedTest
	@MethodSource("games")
	void is_made_of_what_the_script_knows(Game game) {
		var scenery = game.system().battlefield().scenery();

		assertThat(names(Mood.values())).containsAll(scenery.moods());
		assertThat(names(Ground.values())).containsAll(scenery.grounds());
		assertThat(names(Thing.values())).containsAll(scenery.things());
	}

	@ParameterizedTest
	@MethodSource("games")
	void guides_whoever_writes_and_paints_without_going_on_forever(Game game) {
		var system = game.system();

		assertThat(List.of(system.writingGuidance(), system.paintingGuidance(), system.sceneryGuidance())).doesNotHaveDuplicates()
				.allSatisfy(guidance -> assertThat(guidance).hasSizeBetween(SHORTEST_GUIDANCE, LONGEST_GUIDANCE).contains("\n\n").doesNotContain("\u2014", "  ", "\n\n\n"));
	}

	@ParameterizedTest
	@MethodSource("games")
	void fits_on_a_screen_and_on_a_map(Game game) {
		var system = game.system();
		var fields = system.sheet().stream().map(SheetSection::fields).flatMap(List::stream).toList();

		assertThat(system.name()).hasSizeLessThanOrEqualTo(LONGEST_LABEL);
		assertThat(system.setting()).hasSizeLessThanOrEqualTo(120);
		assertThat(fields).hasSizeBetween(5, 40).allSatisfy(field -> assertThat(field.label()).hasSizeLessThanOrEqualTo(LONGEST_LABEL));
		assertThat(fields).filteredOn(field -> field.kind() == FieldKind.CHOICE).allSatisfy(field -> assertThat(field.options()).hasSizeBetween(2, 40));
		assertThat(system.battlefield().conditions()).hasSizeLessThanOrEqualTo(24);
		assertThat(system.battlefield().areas()).allSatisfy(area -> assertThat(area.size()).isLessThanOrEqualTo(Math.min(BattleMap.WIDEST, BattleMap.HIGHEST)));
	}

	@ParameterizedTest
	@MethodSource("games")
	void lets_an_empty_sheet_fight(Game game) {
		var profile = game.fight().combatProfile(new Sheet(Map.of()));

		assertThat(profile.space()).isEqualTo(1);
		assertThat(profile.numbers()).isNotEmpty();
		assertThat(profile.tracks()).isNotEmpty().allSatisfy(track -> {
			assertThat(track.outAt()).isPositive().isEqualTo(track.most());
			assertThat(track.badlyHurtAt()).isBetween(1, track.outAt());
		}).extracting(DamageTrack::key).doesNotHaveDuplicates();
	}

	private static Stream<String> names(Enum<?>[] values) {
		return Stream.of(values).map(Enum::name);
	}
}
