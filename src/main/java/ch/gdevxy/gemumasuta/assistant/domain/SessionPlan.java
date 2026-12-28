package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

/** A session decided but not yet written out, so that its scenes can be written side by side and still fit. */
public record SessionPlan(String title, String recap, String opening, List<Hour> timeline, List<ScenePlan> scenes) {

	private static final int ENOUGH_CHANCES = 2;

	/**
	 * @param atmosphere null for the usual one of its place
	 * @param fight what the fight is about, blank when there is none
	 */
	public record ScenePlan(String name, String place, Mood mood, Atmosphere atmosphere, String idea, List<UUID> people, List<UUID> secrets,
			String fight) {

		public boolean hasFight() {
			return !fight.isBlank();
		}

		private ScenePlan revealing(UUID secret) {
			return new ScenePlan(name, place, mood, atmosphere, idea, people, Stream.concat(secrets.stream(), Stream.of(secret)).toList(), fight);
		}
	}

	/** Players miss things, so each of these secrets gets two scenes to come out in, starting with the emptiest scenes. */
	public SessionPlan withSecondChances(Collection<UUID> secrets) {
		List<ScenePlan> planned = new ArrayList<>(scenes);
		for (UUID secret : secrets) {
			while (chances(planned, secret) < Math.min(ENOUGH_CHANCES, planned.size())) {
				ScenePlan emptiest = planned.stream().filter(scene -> !scene.secrets().contains(secret))
						.min(Comparator.comparingInt(scene -> scene.secrets().size())).orElseThrow();
				planned.set(planned.indexOf(emptiest), emptiest.revealing(secret));
			}
		}
		return new SessionPlan(title, recap, opening, timeline, List.copyOf(planned));
	}

	private static long chances(List<ScenePlan> scenes, UUID secret) {
		return scenes.stream().filter(scene -> scene.secrets().contains(secret)).count();
	}
}
