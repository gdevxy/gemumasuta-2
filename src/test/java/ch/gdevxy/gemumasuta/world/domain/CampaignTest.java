package ch.gdevxy.gemumasuta.world.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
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
			Campaign.begin(new GmId(UUID.randomUUID()), GameKeys.SHADOWRUN, details("Wet Neon"));

	@Test
	void revising_moves_the_version_on() {
		var revised = campaign.revise(GameKeys.SHADOWRUN, details("Dry Neon"), 0);

		assertThat(revised.version()).isEqualTo(1);
		assertThat(revised.details().title()).isEqualTo("Dry Neon");
	}

	@Test
	void revising_something_older_is_refused() {
		var revised = campaign.revise(GameKeys.SHADOWRUN, details("Dry Neon"), 0);

		assertThatExceptionOfType(StaleVersionException.class)
				.isThrownBy(() -> revised.revise(GameKeys.SHADOWRUN, details("Neon"), 0));
	}

	@Test
	void the_game_cannot_change_under_the_people_in_it() {
		assertThatExceptionOfType(InvalidInputException.class)
				.isThrownBy(() -> campaign.revise(GameKeys.PARANOIA, details("Wet Neon"), 0));
	}

	@Test
	void a_campaign_has_room_for_a_lot_but_not_for_everything() {
		campaign.checkRoomForPeople(300);

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> campaign.checkRoomForPeople(301))
				.withMessage("People in one campaign: 300 is the most");
	}

	@Test
	void a_language_changes_only_when_another_is_named() {
		var french = campaign.revise(GameKeys.SHADOWRUN, CampaignDetails.written("Wet Neon", "", "", Party.called(List.of()), Language.FRENCH), 0);

		var renamed = french.revise(GameKeys.SHADOWRUN, details("Dry Neon"), 1);
		var german = renamed.revise(GameKeys.SHADOWRUN, CampaignDetails.written("Dry Neon", "", "", Party.called(List.of()), Language.GERMAN), 2);

		assertThat(campaign.details().language()).isNull();
		assertThat(renamed.details().language()).isEqualTo(Language.FRENCH);
		assertThat(renamed.details().title()).isEqualTo("Dry Neon");
		assertThat(german.details().language()).isEqualTo(Language.GERMAN);
	}

	@Test
	void music_stays_until_somebody_says_something_about_it() {
		var rain = new Track(UUID.randomUUID(), "Rain", "", "", null, During.SCENE);
		var raining = campaign.revise(GameKeys.SHADOWRUN, details("Wet Neon").withMusic(List.of(rain)), 0);

		var renamed = raining.revise(GameKeys.SHADOWRUN, details("Dry Neon"), 1);
		var silent = renamed.revise(GameKeys.SHADOWRUN, details("Dry Neon").withMusic(List.of()), 2);

		assertThat(renamed.details().music()).containsExactly(rain);
		assertThat(silent.details().music()).isEmpty();
	}

	private static CampaignDetails details(String title) {
		return CampaignDetails.written(title, "", "", Party.called(List.of()), null);
	}
}
