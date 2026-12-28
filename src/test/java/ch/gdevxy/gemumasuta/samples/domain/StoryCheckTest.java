package ch.gdevxy.gemumasuta.samples.domain;

import static ch.gdevxy.gemumasuta.samples.domain.SmallStory.GUARD;
import static ch.gdevxy.gemumasuta.samples.domain.SmallStory.PLAYER;
import static ch.gdevxy.gemumasuta.samples.domain.SmallStory.fighting;
import static ch.gdevxy.gemumasuta.samples.domain.SmallStory.peaceful;
import static ch.gdevxy.gemumasuta.samples.domain.SmallStory.scene;
import static ch.gdevxy.gemumasuta.samples.domain.SmallStory.with;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.samples.domain.Story.Foe;
import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.script.Weather;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class StoryCheckTest {

	private static final List<String> READ = List.of("There's a door.");
	private static final List<String> GUARDED = List.of("guard");
	private static final List<String> KEY = List.of("key");

	@Test
	void a_complete_story_has_no_flaws() {
		assertThat(StoryCheck.flawsOf(SmallStory.flawless())).isEmpty();
	}

	@Test
	void a_secret_needs_two_chances() {
		assertThat(StoryCheck.flawsOf(with(peaceful())))
				.containsExactly("secret key can come out in only 1 scene(s)");
	}

	@Test
	void a_scene_only_mentions_people_who_exist() {
		assertThat(StoryCheck.flawsOf(with(peaceful(), scene(READ, List.of("ghost"), KEY, null))))
				.containsExactly("The door mentions unknown person ghost");
	}

	@Test
	void a_scene_only_mentions_secrets_that_exist() {
		assertThat(StoryCheck.flawsOf(with(peaceful(), peaceful(), scene(READ, GUARDED, List.of("rumour"), null))))
				.containsExactly("The door mentions unknown secret rumour");
	}

	@Test
	void an_atmosphere_has_a_time_of_day_or_is_left_out() {
		var timeless = new Atmosphere(null, null, Weather.RAIN);
		var timed = new Atmosphere(DayTime.NIGHT, null, null);

		assertThat(StoryCheck.flawsOf(with(peaceful(), scene(null, READ, GUARDED, KEY, null), scene(timed, READ, GUARDED, KEY, null)))).isEmpty();
		assertThat(StoryCheck.flawsOf(with(peaceful(), scene(timeless, READ, GUARDED, KEY, null))))
				.containsExactly("The door has an atmosphere without a time of day");
	}

	@Test
	void a_scene_needs_something_to_read_aloud() {
		assertThat(StoryCheck.flawsOf(with(peaceful(), scene(List.of(), GUARDED, KEY, null))))
				.containsExactly("The door has no read aloud");
	}

	@Test
	void an_empty_paragraph_leaves_the_gm_without_words() {
		assertThat(StoryCheck.flawsOf(with(peaceful(), scene(List.of(" "), GUARDED, KEY, null))))
				.containsExactly("The door has an empty text");
	}

	@Test
	void whoever_fights_is_in_the_scene() {
		assertThat(StoryCheck.flawsOf(with(peaceful(), fighting(new Foe("ghost", "Ghost", 0, 0), PLAYER))))
				.containsExactly("ghost fights in The door without being there");
	}

	@ParameterizedTest(name = "square {0}")
	@ValueSource(ints = {-1, 2, 3, 5})
	void nobody_stands_off_the_map_or_inside_a_wall_or_vehicle(int x) {
		assertThat(StoryCheck.flawsOf(with(peaceful(), fighting(new Foe("guard", "Guard", x, 0), PLAYER))))
				.singleElement().asString().contains("off the map or inside something solid");
	}

	@Test
	void two_people_never_share_a_square() {
		assertThat(StoryCheck.flawsOf(with(peaceful(), fighting(GUARD, new Spot(0, 0)))))
				.singleElement().asString().contains("two people on one square");
	}

	@Test
	void pieces_stay_on_the_map() {
		var map = new BattleMap(5, 1, Ground.TILE, List.of(new Piece(PieceKind.LIGHT, 4, 0, 2, 1)));
		assertThat(StoryCheck.flawsOf(with(peaceful(), fighting(map, GUARD, PLAYER))))
				.singleElement().asString().contains("a piece off the map");
	}

	@Test
	void a_map_is_at_most_forty_by_thirty() {
		var map = new BattleMap(41, 1, Ground.TILE, List.of());
		assertThat(StoryCheck.flawsOf(with(peaceful(), fighting(map, GUARD, PLAYER))))
				.containsExactly("Door has an impossible map");
	}
}
