package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.domain.Cue;
import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.Improvisation;
import ch.gdevxy.gemumasuta.play.domain.LogEntry;
import java.util.List;
import java.util.Map;
import java.util.UUID;

record StoredEvening(UUID currentScene, List<UUID> visited, int hour, Map<UUID, Integer> readUpTo, List<UUID> learned,
		List<StoredCue> cues, List<StoredLogEntry> log, UUID battle) {

	static StoredEvening of(Evening.State state) {
		return new StoredEvening(state.currentScene(), state.visited(), state.hour(), state.readUpTo(), state.learned(),
				state.cues().stream().map(StoredCue::of).toList(),
				state.log().stream().map(entry -> new StoredLogEntry(entry.text(), entry.about())).toList(), state.battle());
	}

	Evening.State toState() {
		return new Evening.State(currentScene, Missing.toList(visited), hour, Missing.toMap(readUpTo), Missing.toList(learned),
				Missing.toList(cues, StoredCue::toCue),
				Missing.toList(log, entry -> new LogEntry(entry.text, entry.about)), battle);
	}

	record StoredCue(UUID id, UUID scene, String prompt, String read, List<Spoken> lines, String note, boolean kept) {

		static StoredCue of(Cue cue) {
			var words = cue.words();
			return new StoredCue(cue.id(), cue.sceneId(), words.prompt(), words.read(),
					words.lines().stream().map(line -> new Spoken(line.who(), line.say(), line.how())).toList(), words.note(), cue.kept());
		}

		Cue toCue() {
			var spoken = Missing.toList(lines, line -> new EveningView.Spoken(line.who, line.say, line.how));
			return new Cue(id, scene, new Improvisation(prompt, read, spoken, note), kept);
		}
	}

	record Spoken(String who, String say, String how) {
	}

	record StoredLogEntry(String text, UUID about) {
	}
}
