package ch.gdevxy.gemumasuta.samples.domain;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.CampaignId;
import org.junit.jupiter.api.Test;

class StoryCopyTest {

	private final StoryCopy copy = new StoryCopy(SmallStory.flawless());

	@Test
	void scenes_and_fights_point_at_the_copied_people_and_secrets() {
		var world = copy.world();
		var guard = world.people().getFirst().id();
		var campaign = CampaignId.random();

		var session = copy.session(campaign);

		assertThat(session.campaign()).isEqualTo(campaign);
		assertThat(session.scenes()).allSatisfy(scene -> {
			assertThat(scene.atmosphere()).isEqualTo(SmallStory.AT_NIGHT);
			assertThat(scene.people()).containsExactly(guard);
			assertThat(scene.secrets()).containsExactly(world.secrets().getFirst().id());
		});
		assertThat(session.scenes().getFirst().fight()).isNull();
		assertThat(session.scenes().getLast().fight().foes()).singleElement()
				.satisfies(foe -> assertThat(foe.personId()).isEqualTo(guard));
	}

	@Test
	void a_copy_is_in_the_language_the_stories_are_written_in() {
		assertThat(copy.world().language()).isEqualTo(Language.ENGLISH);
	}

	@Test
	void two_copies_share_no_id() {
		var other = new StoryCopy(SmallStory.flawless());

		assertThat(other.world().people().getFirst().id()).isNotEqualTo(copy.world().people().getFirst().id());
		assertThat(other.world().secrets().getFirst().id()).isNotEqualTo(copy.world().secrets().getFirst().id());
	}
}
