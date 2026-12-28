package ch.gdevxy.gemumasuta.world.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.world.Track.During;
import ch.gdevxy.gemumasuta.world.Track;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CampaignTest {

	private final Campaign campaign =
			Campaign.begin(new GmId(UUID.randomUUID()), GameKey.SHADOWRUN, details("Wet Neon"));

	@Test
	void revising_moves_the_version_on() {
		var revised = campaign.revise(GameKey.SHADOWRUN, details("Dry Neon"), 0);

		assertThat(revised.version()).isEqualTo(1);
		assertThat(revised.details().title()).isEqualTo("Dry Neon");
	}

	@Test
	void revising_something_older_is_refused() {
		var revised = campaign.revise(GameKey.SHADOWRUN, details("Dry Neon"), 0);

		assertThatExceptionOfType(StaleVersionException.class)
				.isThrownBy(() -> revised.revise(GameKey.SHADOWRUN, details("Neon"), 0));
	}

	@Test
	void the_game_cannot_change_under_the_people_in_it() {
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> campaign.revise(GameKey.PARANOIA, details("Wet Neon"), 0));
	}

	@Test
	void empty_player_names_are_left_out() {
		assertThat(CampaignDetails.written("Wet Neon", null, null, List.of("Ana", " "), null).players()).containsExactly("Ana");
	}

	@Test
	void a_campaign_has_room_for_a_lot_but_not_for_everything() {
		campaign.checkRoomForPeople(300);

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> campaign.checkRoomForPeople(301))
				.withMessage("People in one campaign: 300 is the most");
	}

	@Test
	void a_language_changes_only_when_another_is_named() {
		var french = campaign.revise(GameKey.SHADOWRUN, CampaignDetails.written("Wet Neon", "", "", List.of(), Language.FRENCH), 0);

		var renamed = french.revise(GameKey.SHADOWRUN, details("Dry Neon"), 1);
		var german = renamed.revise(GameKey.SHADOWRUN, CampaignDetails.written("Dry Neon", "", "", List.of(), Language.GERMAN), 2);

		assertThat(campaign.details().language()).isNull();
		assertThat(renamed.details().language()).isEqualTo(Language.FRENCH);
		assertThat(renamed.details().title()).isEqualTo("Dry Neon");
		assertThat(german.details().language()).isEqualTo(Language.GERMAN);
	}

	@Test
	void music_stays_until_somebody_says_something_about_it() {
		var rain = new Track(UUID.randomUUID(), "Rain", "", "", null, During.SCENE);
		var raining = campaign.revise(GameKey.SHADOWRUN, details("Wet Neon").withMusic(List.of(rain)), 0);

		var renamed = raining.revise(GameKey.SHADOWRUN, details("Dry Neon"), 1);
		var silent = renamed.revise(GameKey.SHADOWRUN, details("Dry Neon").withMusic(List.of()), 2);

		assertThat(renamed.details().music()).containsExactly(rain);
		assertThat(silent.details().music()).isEmpty();
	}

	private static CampaignDetails details(String title) {
		return CampaignDetails.written(title, "", "", List.of(), null);
	}
}
