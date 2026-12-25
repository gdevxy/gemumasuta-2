package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.world.WorldView;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

/** Short names such as p1 and s2 for people and secrets, so that the writer never sees or invents an id. */
public final class Handles {

	private final Map<String, UUID> people;
	private final Map<String, UUID> secrets;
	private final Map<UUID, String> handles = new HashMap<>();

	private Handles(Map<String, UUID> people, Map<String, UUID> secrets) {
		this.people = people;
		this.secrets = secrets;
		people.forEach((handle, id) -> handles.putIfAbsent(id, handle));
		secrets.forEach((handle, id) -> handles.putIfAbsent(id, handle));
	}

	/** Numbers everyone and everything in order. A person also answers to their name. */
	public static Handles of(WorldView world) {
		Map<String, UUID> people = new LinkedHashMap<>();
		world.people().forEach(person -> people.put("p" + (people.size() + 1), person.id()));
		world.people().forEach(person -> people.putIfAbsent(normal(person.name()), person.id()));
		Map<String, UUID> secrets = new LinkedHashMap<>();
		world.secrets().forEach(secret -> secrets.put("s" + (secrets.size() + 1), secret.id()));
		return new Handles(people, secrets);
	}

	/** For handles the writer chose itself, already in their normal form. */
	public static Handles chosen(Map<String, UUID> people, Map<String, UUID> secrets) {
		return new Handles(people, secrets);
	}

	public String of(UUID id) {
		return handles.getOrDefault(id, "?");
	}

	public Optional<UUID> person(String handle) {
		return Optional.ofNullable(people.get(normal(handle)));
	}

	public List<UUID> people(List<String> wanted) {
		return known(wanted, people);
	}

	public List<UUID> secrets(List<String> wanted) {
		return known(wanted, secrets);
	}

	private static List<UUID> known(List<String> wanted, Map<String, UUID> ids) {
		return Stream.ofNullable(wanted).flatMap(List::stream).map(handle -> ids.get(normal(handle)))
				.filter(Objects::nonNull).distinct().toList();
	}

	public static String normal(String handle) {
		return handle == null ? "" : handle.replaceAll("[\\[\\]]", "").strip().toLowerCase(Locale.ROOT);
	}
}
