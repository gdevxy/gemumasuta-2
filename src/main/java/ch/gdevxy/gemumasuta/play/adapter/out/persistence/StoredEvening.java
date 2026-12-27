package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.domain.Cue;
import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.Find;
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

	record StoredCue(UUID id, UUID scene, String prompt, String read, List<Spoken> lines, String note, List<StoredFind> finds, boolean kept) {

		static StoredCue of(Cue cue) {
			var words = cue.words();
			return new StoredCue(cue.id(), cue.sceneId(), words.prompt(), words.read(),
					words.lines().stream().map(line -> new Spoken(line.who(), line.say(), line.how())).toList(), words.note(),
					words.finds().stream().map(StoredFind::of).toList(), cue.kept());
		}

		Cue toCue() {
			var spoken = Missing.toList(lines, line -> new EveningView.Spoken(line.who, line.say, line.how));
			return new Cue(id, scene, new Improvisation(prompt, read, spoken, note, Missing.toList(finds, StoredFind::toFind)), kept);
		}
	}

	record Spoken(String who, String say, String how) {
	}

	/** @param book null, like the page, when it is made up */
	record StoredFind(UUID id, String name, String amount, String about, UUID book, Integer page, boolean kept) {

		static StoredFind of(Find find) {
			var at = find.page();
			return new StoredFind(find.id(), find.name(), find.amount(), find.about(), at == null ? null : at.book(), at == null ? null : at.page(), find.kept());
		}

		Find toFind() {
			return new Find(id, name, amount, about, book == null || page == null ? null : new Place(book, page), kept);
		}
	}

	record StoredLogEntry(String text, UUID about) {
	}
}
