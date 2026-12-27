package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.domain.Cue;
import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.EveningRepository;
import ch.gdevxy.gemumasuta.play.domain.Find;
import ch.gdevxy.gemumasuta.play.domain.LogEntry;
import ch.gdevxy.gemumasuta.play.domain.Story;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** Leaves out scenes and secrets that were deleted during the evening. */
@Component
@RequiredArgsConstructor
class EveningViews {

	private final EveningRepository evenings;
	private final FindPages findPages;

	EveningView of(Evening evening, Story story) {
		var pages = findPages.known(evening.owner(), evening.cues().stream().flatMap(cue -> cue.words().finds().stream()).toList());
		return new EveningView(evening.id(), evening.session(), ifStillThere(evening.currentScene(), story),
				evening.visited().stream().filter(scene -> story.findScene(scene).isPresent()).toList(),
				Math.min(evening.hour(), story.lastHour()), readUpTo(evening, story),
				evenings.learned(evening.owner(), evening.campaign()).stream().filter(story::hasSecret).toList(),
				evening.cues().stream().map(cue -> of(cue, story, pages)).toList(),
				evening.log().stream().map(LogEntry::text).toList(), evening.battle());
	}

	private static Map<UUID, Integer> readUpTo(Evening evening, Story story) {
		var readable = new LinkedHashMap<UUID, Integer>();
		evening.readUpTo().forEach((id, read) -> story.findScene(id)
				.ifPresent(scene -> readable.put(id, Math.min(read, scene.readAloud().size()))));
		return readable;
	}

	private static EveningView.Cue of(Cue cue, Story story, Map<Place, PageRef> pages) {
		var words = cue.words();
		return new EveningView.Cue(cue.id(), ifStillThere(cue.sceneId(), story), words.prompt(), words.read(), words.lines(), words.note(),
				words.finds().stream().map(find -> of(find, pages)).toList(), cue.kept());
	}

	private static EveningView.Find of(Find find, Map<Place, PageRef> pages) {
		return new EveningView.Find(find.id(), find.name(), find.amount(), find.about(), find.page() == null ? null : pages.get(find.page()), find.kept());
	}

	private static UUID ifStillThere(UUID scene, Story story) {
		return story.findScene(scene).map(SceneView::id).orElse(null);
	}
}
