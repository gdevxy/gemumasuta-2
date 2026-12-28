package ch.gdevxy.gemumasuta.assistant.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import ch.gdevxy.gemumasuta.assistant.BerthNine;
import ch.gdevxy.gemumasuta.assistant.domain.SecretChances.AtRisk;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan.ScenePlan;
import ch.gdevxy.gemumasuta.script.Mood;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SessionPlanTest {

	private static final UUID A = new UUID(1, 1);
	private static final UUID B = new UUID(1, 2);

	@Test
	void every_secret_gets_two_scenes_to_come_out_in() {
		SessionPlan plan = plan(List.of(List.of(A), List.of(), List.of())).withSecondChances(List.of(A, B));

		assertThat(List.of(A, B)).allSatisfy(secret ->
				assertThat(plan.scenes()).filteredOn(scene -> scene.secrets().contains(secret)).hasSize(2));
		assertThat(plan.scenes()).allSatisfy(scene -> assertThat(scene.secrets()).doesNotHaveDuplicates().hasSizeBetween(1, 2));
	}

	@Test
	void a_single_scene_is_as_good_as_it_gets() {
		assertThat(plan(List.of(List.of())).withSecondChances(List.of(A)).scenes()).singleElement()
				.satisfies(scene -> assertThat(scene.secrets()).containsExactly(A));
	}

	@Test
	void secrets_with_fewer_than_two_scenes_are_at_risk_unless_the_players_know_them() {
		assertThat(SecretChances.atRisk(BerthNine.STORY)).extracting(risk -> risk.secret().id(), risk -> risk.scenes().size())
				.containsExactly(tuple(BerthNine.SOLD, 0));

		Story notPlayed = new Story(BerthNine.STORY.game(), BerthNine.WORLD, Optional.of(BerthNine.SCRIPT), Optional.empty(), Set.of());
		assertThat(SecretChances.atRisk(notPlayed)).extracting(AtRisk::secret).extracting(secret -> secret.id())
				.containsExactly(BerthNine.DAUGHTER, BerthNine.SOLD);
	}

	private static SessionPlan plan(List<List<UUID>> secrets) {
		return new SessionPlan("", "", "", List.of(), secrets.stream()
				.map(known -> new ScenePlan("Scene " + known, "", Mood.STREET, null, "", List.of(), known, "")).toList());
	}
}
