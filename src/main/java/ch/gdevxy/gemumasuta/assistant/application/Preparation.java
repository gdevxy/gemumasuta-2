package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Answer;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Gap;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Outline;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.PersonDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Question;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.SessionDraft;
import ch.gdevxy.gemumasuta.assistant.domain.SecretChances;
import ch.gdevxy.gemumasuta.assistant.domain.SecretChances.AtRisk;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.GapsPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.PersonPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.QuestionsPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.ScenePrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.SketchPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.repair.Blueprint;
import ch.gdevxy.gemumasuta.assistant.domain.repair.Repair;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Help before the evening: from an idea to a story without holes. */
@Service
@RequiredArgsConstructor
public class Preparation {

	private static final String NO_IDEA = "Start with an idea. One sentence is enough.";

	private final Library library;
	private final Rulesets rulesets;
	private final Writer writer;
	private final Allowance allowance;
	private final SideBySide sideBySide;

	public List<Question> questions(GmId gm, GameKey key, String idea) {
		GameSystem game = rulesets.get(key);
		String request = Request.required(idea, NO_IDEA);
		return allowance.spend(gm, () -> Repair.questions(writer.write(QuestionsPrompt.of(game, request))));
	}

	public Outline outline(GmId gm, GameKey key, String idea, List<Answer> answers) {
		GameSystem game = rulesets.get(key);
		String request = Request.required(idea, NO_IDEA);
		List<Answer> given = answers.stream().filter(answer -> !Request.optional(answer.answer()).isBlank()).toList();
		return allowance.spend(gm, () -> writtenOut(game, Blueprint.of(key, writer.write(SketchPrompt.of(game, request, given)))));
	}

	private Outline writtenOut(GameSystem game, Blueprint blueprint) {
		Story story = Story.of(game, blueprint.world());
		SessionPlan plan = blueprint.plan();
		Repair repair = new Repair(rulesets, game, blueprint.world());
		Stream<Callable<Object>> people = blueprint.world().people().stream()
				.map(person -> () -> repair.person(writer.write(PersonPrompt.sketched(game, blueprint, person))).as(person));
		Stream<Callable<Object>> scenes = plan.scenes().stream()
				.map(scene -> () -> repair.scene(writer.write(ScenePrompt.planned(story, plan, scene)), scene));
		List<Object> parts = sideBySide.run(Stream.concat(people, scenes).toList());

		var campaign = blueprint.world().campaign();
		return new Outline(campaign.title(), campaign.premise(), campaign.tone(), blueprint.world().secrets(), only(NewPerson.class, parts),
				new SessionDraft(plan.title(), plan.recap(), plan.opening(), plan.timeline(), only(NewScene.class, parts)));
	}

	private static <T> List<T> only(Class<T> type, List<Object> parts) {
		return parts.stream().filter(type::isInstance).map(type::cast).toList();
	}

	public PersonDraft person(GmId gm, CampaignId campaign, String brief) {
		Story story = library.campaign(gm, campaign);
		String request = Request.optional(brief);
		return allowance.spend(gm, () -> repairFor(story).person(writer.write(PersonPrompt.asked(story, request))));
	}

	public NewScene scene(GmId gm, SessionId session, String brief) {
		Story story = library.session(gm, session);
		String request = Request.optional(brief);
		return allowance.spend(gm, () -> repairFor(story).scene(writer.write(ScenePrompt.asked(story, request))));
	}

	public List<Gap> gaps(GmId gm, SessionId session) {
		Story story = library.session(gm, session);
		List<AtRisk> atRisk = SecretChances.atRisk(story);
		return allowance.spend(gm, () -> repairFor(story).gaps(writer.write(GapsPrompt.of(story, atRisk)), atRisk));
	}

	private Repair repairFor(Story story) {
		return new Repair(rulesets, story.game(), story.world());
	}
}
