package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** What people of a scene are called in books of other languages. They stay the same for an evening, so nobody is asked twice. Lives in memory. */
class BookWordMemory {

	private static final int MOST = 1_000;

	private final Map<Key, String> words = new LinkedHashMap<>(16, 0.75f, true) {

		@Override
		protected boolean removeEldestEntry(Map.Entry<Key, String> eldest) {
			return size() > MOST;
		}
	};

	/** Whoever is changed is somebody new. */
	private record Key(UUID person, long version, Set<Language> languages) {

		static Key of(PersonView person, Set<Language> languages) {
			return new Key(person.id(), person.version(), Set.copyOf(languages));
		}
	}

	synchronized Optional<String> of(PersonView person, Set<Language> languages) {
		return Optional.ofNullable(words.get(Key.of(person, languages)));
	}

	synchronized void remember(PersonView person, Set<Language> languages, String found) {
		words.put(Key.of(person, languages), found);
	}
}
