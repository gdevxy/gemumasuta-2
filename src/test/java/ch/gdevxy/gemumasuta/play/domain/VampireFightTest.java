package ch.gdevxy.gemumasuta.play.domain;

import static ch.gdevxy.gemumasuta.play.domain.Stage.DOCK;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import ch.gdevxy.gemumasuta.ruleset.domain.Sheet;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** With six boxes of Health and four of Willpower. */
class VampireFightTest {

	private final Game vampire = RealGames.called("vampire-5e");
	private final Battle battle = begin();

	@Test
	void blow_after_blow_leaves_somebody_impaired_and_then_out() {
		hurt("health", 8, Harm.LIGHTER);
		assertHealth(4, 0, Condition.HURT);

		hurt("health", 6, Harm.LIGHTER);
		assertHealth(6, 1, Condition.BADLY_HURT);

		hurt("health", 4, Harm.GRAVER);
		assertHealth(6, 5, Condition.BADLY_HURT);

		hurt("health", 1, Harm.LIGHTER);
		assertHealth(6, 6, Condition.OUT);
		assertThat(guard().out()).isTrue();
	}

	@Test
	void whoever_has_no_willpower_left_goes_on_fighting() {
		hurt("willpower", 1, Harm.SPENT);
		assertThat(guard().damage()).containsEntry("willpower", 1);

		hurt("willpower", 9, Harm.GRAVER);

		assertThat(guard().grave()).containsEntry("willpower", 4);
		assertThat(guard().condition()).isEqualTo(Condition.UNHURT);
	}

	private Battle begin() {
		var story = Stage.story("Ana");
		var evening = Evening.begin(new GmId(UUID.randomUUID()), story.session().campaignId(), story.session().id());
		var profile = vampire.fight().combatProfile(new Sheet(Map.of("stamina", "3")));
		return new Muster(vampire.system(), _ -> profile, _ -> 1).begin(evening, story.scene(DOCK), story);
	}

	private void hurt(String track, int amount, Harm harm) {
		battle.hurt(track, Map.of(guard().id(), amount), harm);
	}

	private void assertHealth(int marked, int grave, Condition condition) {
		assertThat(guard().damage()).containsEntry("health", marked);
		assertThat(guard().grave().getOrDefault("health", 0)).isEqualTo(grave);
		assertThat(guard().condition()).isEqualTo(condition);
	}

	private Combatant guard() {
		return battle.combatants().stream().filter(one -> Stage.GUARD.equals(one.personId())).findFirst().orElseThrow();
	}
}
