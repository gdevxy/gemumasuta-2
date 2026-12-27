package ch.gdevxy.gemumasuta.provider.domain;

import static ch.gdevxy.gemumasuta.provider.AiProvider.GEMINI;
import static ch.gdevxy.gemumasuta.provider.AiProvider.OPENAI;
import static ch.gdevxy.gemumasuta.provider.Job.PAINTING;
import static ch.gdevxy.gemumasuta.provider.Job.WRITING;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

class KeyRingTest {

	private static final ApiKey KEY = ApiKey.typed("not-a-real-key-00004f2a");

	@Test
	void the_first_key_does_everything() {
		var ring = ring(Map.of(), OPENAI);

		assertThat(ring.doing(PAINTING)).contains(OPENAI);
		assertThat(ring.doing(WRITING)).contains(OPENAI);
	}

	@Test
	void a_second_key_changes_nothing_until_it_is_chosen() {
		var ring = ring(Map.of(), OPENAI, GEMINI);

		assertThat(ring.doing(PAINTING)).contains(OPENAI);
		assertThat(ring.choosing(GEMINI, OPENAI).doing(PAINTING)).contains(GEMINI);
	}

	@Test
	void each_job_has_its_own_choice() {
		var ring = ring(Map.of(), GEMINI, OPENAI).choosing(OPENAI, GEMINI);

		assertThat(ring.doing(PAINTING)).contains(OPENAI);
		assertThat(ring.doing(WRITING)).contains(GEMINI);
	}

	@Test
	void only_a_provider_with_a_key_can_be_chosen() {
		var ring = ring(Map.of(), GEMINI);

		assertThatThrownBy(() -> ring.choosing(GEMINI, OPENAI)).isInstanceOf(InvalidInputException.class)
				.hasMessage("There is no key for OpenAI yet. Add one first.");
		assertThatThrownBy(() -> ring.choosing(null, GEMINI)).isInstanceOf(InvalidInputException.class)
				.hasMessage("Choose one that paints and one that writes.");
	}

	@Test
	void a_removed_key_hands_its_work_to_the_other() {
		assertThat(ring(Map.of(PAINTING, GEMINI, WRITING, OPENAI), OPENAI).doing(PAINTING)).contains(OPENAI);
	}

	@Test
	void without_keys_nothing_is_done() {
		assertThat(ring(Map.of(PAINTING, GEMINI)).doing(PAINTING)).isEmpty();
	}

	private static KeyRing ring(Map<Job, AiProvider> wishes, AiProvider... oldestFirst) {
		var keys = new LinkedHashMap<AiProvider, ApiKey>();
		for (var provider : oldestFirst) {
			keys.put(provider, KEY);
		}
		return new KeyRing(keys, wishes);
	}
}
