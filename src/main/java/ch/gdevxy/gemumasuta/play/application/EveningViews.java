package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.domain.Cue;
import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.LogEntry;
import ch.gdevxy.gemumasuta.play.domain.Story;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/** Leaves out scenes and secrets that were deleted during the evening. */
final class EveningViews {

	private EveningViews() {
	}

	static EveningView of(Evening evening, Story story) {
		var currentScene = story.findScene(evening.currentScene()).map(scene -> scene.id()).orElse(null);
		return new EveningView(evening.id(), evening.session(), currentScene,
				evening.visited().stream().filter(scene -> story.findScene(scene).isPresent()).toList(),
				Math.min(evening.hour(), story.lastHour()), readUpTo(evening, story),
				evening.learned().stream().filter(story::hasSecret).toList(),
				evening.cues().stream().map(EveningViews::of).toList(),
				evening.log().stream().map(LogEntry::text).toList(), evening.battle());
	}

	private static Map<UUID, Integer> readUpTo(Evening evening, Story story) {
		var readable = new LinkedHashMap<UUID, Integer>();
		evening.readUpTo().forEach((id, read) -> story.findScene(id)
				.ifPresent(scene -> readable.put(id, Math.min(read, scene.readAloud().size()))));
		return readable;
	}

	private static EveningView.Cue of(Cue cue) {
		var words = cue.words();
		return new EveningView.Cue(cue.id(), cue.sceneId(), words.prompt(), words.read(), words.lines(), words.note(), cue.kept());
	}
}
