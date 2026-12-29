package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.application.Consultation.Shelf;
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
import ch.gdevxy.gemumasuta.shared.Language;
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
	private final Allowance allowance;
	private final SideBySide sideBySide;
	private final Consultation consultation;

	/** @param language null for the language of the idea */
	public List<Question> questions(GmId gm, GameKey key, Language language, String idea) {
		GameSystem game = rulesets.offered(key);
		String request = Request.required(idea, NO_IDEA);
		return allowance.spend(gm, 1, pen -> pen.write(QuestionsPrompt.of(game, language, request), Repair::questions));
	}

	/** @param language null for the language of the idea */
	public Outline outline(GmId gm, GameKey key, Language language, String idea, List<Answer> answers) {
		GameSystem game = rulesets.offered(key);
		String request = Request.required(idea, NO_IDEA);
		List<Answer> given = Request.answers(answers);
		return allowance.spend(gm, 1 + Blueprint.MOST_PEOPLE + Repair.MOST_SCENES,
				pen -> writtenOut(pen, game, pen.write(SketchPrompt.of(game, language, request, given), sketch -> Blueprint.of(game, language, sketch))));
	}

	private Outline writtenOut(Pen pen, GameSystem game, Blueprint blueprint) {
		Story story = Story.of(game, blueprint.world());
		SessionPlan plan = blueprint.plan();
		Repair repair = new Repair(rulesets, game, blueprint.world());
		Stream<Callable<Object>> people = blueprint.world().people().stream()
				.map(person -> () -> pen.write(PersonPrompt.sketched(game, blueprint, person), repair::person).as(person));
		Stream<Callable<Object>> scenes = plan.scenes().stream()
				.map(scene -> () -> pen.write(ScenePrompt.planned(story, plan, scene), raw -> repair.scene(raw, scene)));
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
		Shelf shelf = consultation.before(gm, story, request);
		return allowance.spend(gm, 1, shelf.calls(),
				pen -> pen.write(PersonPrompt.asked(story, request, consultation.open(shelf, pen)), repairFor(story)::person));
	}

	public NewScene scene(GmId gm, SessionId session, String brief) {
		Story story = library.session(gm, session);
		String request = Request.optional(brief);
		Shelf shelf = consultation.before(gm, story, request);
		return allowance.spend(gm, 1, shelf.calls(),
				pen -> pen.write(ScenePrompt.asked(story, request, consultation.open(shelf, pen)), raw -> repairFor(story).scene(raw)));
	}

	public List<Gap> gaps(GmId gm, SessionId session) {
		Story story = library.session(gm, session);
		List<AtRisk> atRisk = SecretChances.atRisk(story);
		return allowance.spend(gm, 1, pen -> pen.write(GapsPrompt.of(story, atRisk), raw -> repairFor(story).gaps(raw, atRisk)));
	}

	private Repair repairFor(Story story) {
		return new Repair(rulesets, story.game(), story.world());
	}
}
