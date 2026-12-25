package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Drafts.CueDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.CuePrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.ReplyPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.repair.Repair;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Help during the evening, while everybody waits. */
@Service
@RequiredArgsConstructor
public class AtTheTable {

	private final Library library;
	private final Writer writer;
	private final Allowance allowance;

	public CueDraft cue(GmId gm, SessionId session, UUID sceneId, String whatHappened) {
		Story story = library.session(gm, session);
		SceneView scene = story.scene(sceneId);
		String request = Request.required(whatHappened, "Say what the players just did. A few words are enough.");
		return allowance.spend(gm, () -> Repair.cue(request, writer.write(CuePrompt.of(story, scene, request))));
	}

	public Line reply(GmId gm, SessionId session, UUID sceneId, UUID personId, String said) {
		Story story = library.session(gm, session);
		SceneView scene = story.scene(sceneId);
		PersonView person = story.person(personId);
		String request = Request.required(said, "Say what the players asked. A few words are enough.");
		return allowance.spend(gm, () -> Repair.line(writer.write(ReplyPrompt.of(story, scene, person, request))));
	}
}
