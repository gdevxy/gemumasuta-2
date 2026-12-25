package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Move;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.SessionDraft;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.AftermathPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.NextSessionPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.ScenePrompt;
import ch.gdevxy.gemumasuta.assistant.domain.repair.Repair;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Help after the evening: what the world does next, and the session that grows out of it. */
@Service
@RequiredArgsConstructor
public class Afterwards {

	private final Library library;
	private final Rulesets rulesets;
	private final Writer writer;
	private final Allowance allowance;
	private final SideBySide sideBySide;

	public List<Move> aftermath(GmId gm, SessionId session, String told) {
		Story story = library.session(gm, session);
		String request = Request.optional(told);
		return allowance.spend(gm, () -> repairFor(story).moves(writer.write(AftermathPrompt.of(story, request))));
	}

	public SessionDraft nextSession(GmId gm, SessionId session, List<String> moves) {
		Story story = library.session(gm, session);
		List<String> happened = moves.stream().map(Request::optional).filter(move -> !move.isBlank()).toList();
		return allowance.spend(gm, () -> writtenOut(story, planned(story, happened)));
	}

	private SessionPlan planned(Story story, List<String> moves) {
		SessionPlan plan = repairFor(story).plan(writer.write(NextSessionPrompt.of(story, moves)));
		List<UUID> comingUp = plan.scenes().stream().flatMap(scene -> scene.secrets().stream()).distinct()
				.filter(secret -> !story.learned(secret)).toList();
		return plan.withSecondChances(comingUp);
	}

	private SessionDraft writtenOut(Story story, SessionPlan plan) {
		Repair repair = repairFor(story);
		List<Callable<NewScene>> scenes = plan.scenes().stream()
				.<Callable<NewScene>>map(scene -> () -> repair.scene(writer.write(ScenePrompt.planned(story, plan, scene)), scene)).toList();
		return new SessionDraft(plan.title(), plan.recap(), plan.opening(), plan.timeline(), sideBySide.run(scenes));
	}

	private Repair repairFor(Story story) {
		return new Repair(rulesets, story.game(), story.world());
	}
}
