package ch.gdevxy.gemumasuta.assistant.domain.repair;

import static ch.gdevxy.gemumasuta.assistant.domain.repair.Repair.needed;

import ch.gdevxy.gemumasuta.assistant.domain.Handles;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.SketchedPerson;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.SketchedSecret;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * A sketched story with real ids, on which its people and scenes can be written out side by side.
 *
 * @param knows the secrets each person knows
 */
public record Blueprint(WorldView world, SessionPlan plan, Map<UUID, List<UUID>> knows) {

	public static final int MOST_PEOPLE = 8;
	private static final int MOST_SECRETS = 6;

	public static Blueprint of(GameSystem game, Language language, Answers.Sketch raw) {
		Map<String, SketchedPerson> people = byHandle(raw.people(), SketchedPerson::handle, SketchedPerson::name, MOST_PEOPLE);
		Map<String, SketchedSecret> secrets = byHandle(raw.secrets(), SketchedSecret::handle, SketchedSecret::text, MOST_SECRETS);
		Map<String, UUID> peopleIds = withIds(people);
		Map<String, UUID> secretIds = withIds(secrets);
		Handles handles = Handles.chosen(peopleIds, secretIds);

		CampaignView campaign = new CampaignView(CampaignId.random(), game.key(), language, needed(raw.title(), Clean.NAME),
				needed(raw.premise(), Clean.LONG), Clean.text(raw.tone(), Clean.SHORT), List.of(), 0);
		WorldView world = new WorldView(campaign, identified(people, peopleIds, Blueprint::person),
				identified(secrets, secretIds, (secret, id) -> new SecretView(id, Clean.text(secret.text(), Clean.SHORT))), List.of());
		return new Blueprint(world, Repair.plan(raw.session(), handles, game.battlefield().scenery()).withSecondChances(secretIds.values()),
				people.entrySet().stream().collect(Collectors.toMap(person -> peopleIds.get(person.getKey()),
						person -> handles.secrets(person.getValue().knows()))));
	}

	private static PersonView person(SketchedPerson raw, UUID id) {
		return new PersonView(id, Clean.text(raw.name(), Clean.NAME), Clean.text(raw.role(), Clean.NAME), raw.group(),
				Clean.text(raw.wants(), Clean.SHORT), Clean.text(raw.fears(), Clean.SHORT), Clean.text(raw.look(), Clean.LONG),
				Clean.text(raw.voice(), Clean.LONG), "", List.of(), List.of(), Clean.text(raw.never(), Clean.SHORT), Map.of(), List.of(), List.of(), "",
				null, null, 0);
	}

	private static <T> Map<String, T> byHandle(List<T> raw, Function<T, String> handle, Function<T, String> content, int most) {
		Map<String, T> found = new LinkedHashMap<>();
		Stream.ofNullable(raw).flatMap(List::stream)
				.filter(item -> !Handles.normal(handle.apply(item)).isBlank() && !Clean.text(content.apply(item), Clean.LONG).isBlank())
				.limit(most).forEach(item -> found.putIfAbsent(Handles.normal(handle.apply(item)), item));
		return found;
	}

	private static Map<String, UUID> withIds(Map<String, ?> sketched) {
		Map<String, UUID> ids = new LinkedHashMap<>();
		sketched.keySet().forEach(handle -> ids.put(handle, UUID.randomUUID()));
		return ids;
	}

	private static <T, R> List<R> identified(Map<String, T> sketched, Map<String, UUID> ids, BiFunction<T, UUID, R> view) {
		return needed(sketched.entrySet().stream().map(item -> view.apply(item.getValue(), ids.get(item.getKey()))).toList());
	}
}
