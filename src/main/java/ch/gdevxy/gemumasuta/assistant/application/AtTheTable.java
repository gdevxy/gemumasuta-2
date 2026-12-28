package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.application.Consultation.Shelf;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.CueDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.TrackDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.CuePrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.MusicPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.ReplyPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.repair.Repair;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.Track;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Help during the evening, while everybody waits. */
@Service
@RequiredArgsConstructor
public class AtTheTable {

	private final Library library;
	private final Allowance allowance;
	private final Consultation consultation;

	public CueDraft cue(GmId gm, SessionId session, UUID sceneId, String whatHappened) {
		Story story = library.session(gm, session);
		SceneView scene = story.scene(sceneId);
		String request = Request.atTheTable(whatHappened, "Say what the players just did. A few words are enough.");
		Shelf shelf = consultation.atTheTable(gm, story, scene, request);
		return allowance.spend(gm, 1, shelf.calls(), pen -> {
			Excerpts excerpts = consultation.open(shelf, pen);
			return pen.write(CuePrompt.of(story, scene, request, excerpts), raw -> Repair.cue(request, raw, excerpts));
		});
	}

	/** @param sceneId null for music of the whole story */
	public List<TrackDraft> music(GmId gm, SessionId session, UUID sceneId, String wish) {
		Story story = library.session(gm, session);
		SceneView scene = sceneId == null ? null : story.scene(sceneId);
		List<Track> chosen = Stream.concat(story.world().campaign().music().stream(), scene == null ? Stream.empty() : scene.music().stream()).toList();
		String request = Request.wish(wish);
		return allowance.spend(gm, 1, pen -> pen.write(MusicPrompt.of(story, scene, chosen, request), raw -> Repair.music(raw, chosen)));
	}

	public Line reply(GmId gm, SessionId session, UUID sceneId, UUID personId, String said) {
		Story story = library.session(gm, session);
		SceneView scene = story.scene(sceneId);
		PersonView person = story.person(personId);
		String request = Request.atTheTable(said, "Say what the players asked. A few words are enough.");
		return allowance.spend(gm, 1, pen -> pen.write(ReplyPrompt.of(story, scene, person, request), Repair::line));
	}
}
