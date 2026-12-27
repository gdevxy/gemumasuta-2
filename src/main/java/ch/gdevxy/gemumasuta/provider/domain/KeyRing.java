package ch.gdevxy.gemumasuta.provider.domain;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.SequencedMap;

/**
 * The keys of one game master.
 *
 * @param keys the oldest first
 * @param wishes who does what. A wish without a key waits, and does no harm
 */
public record KeyRing(SequencedMap<AiProvider, ApiKey> keys, Map<Job, AiProvider> wishes) {

	public KeyRing {
		keys = Collections.unmodifiableSequencedMap(new LinkedHashMap<>(keys));
		wishes = Map.copyOf(wishes);
	}

	public Optional<AiProvider> doing(Job job) {
		return Optional.ofNullable(wishes.get(job))
				.filter(keys::containsKey)
				.or(() -> keys.sequencedKeySet().stream().findFirst());
	}

	public KeyRing choosing(AiProvider painting, AiProvider writing) {
		requireKey(painting);
		requireKey(writing);
		return new KeyRing(keys, Map.of(Job.PAINTING, painting, Job.WRITING, writing));
	}

	private void requireKey(AiProvider provider) {
		if (provider == null) {
			throw new InvalidInputException("Choose one that paints and one that writes.");
		}
		if (!keys.containsKey(provider)) {
			throw new InvalidInputException("There is no key for %s yet. Add one first.".formatted(provider.title()));
		}
	}
}
