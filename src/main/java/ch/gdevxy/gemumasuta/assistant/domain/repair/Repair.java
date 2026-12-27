package ch.gdevxy.gemumasuta.assistant.domain.repair;

import ch.gdevxy.gemumasuta.assistant.domain.Drafts.CueDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Gap;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Move;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.PersonDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Question;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Spoken;
import ch.gdevxy.gemumasuta.assistant.domain.Handles;
import ch.gdevxy.gemumasuta.assistant.domain.SecretChances.AtRisk;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan.ScenePlan;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Scenery;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

/** Holds an answer against the contract: repairs what it can, drops what it cannot, and rejects what is then empty. */
public final class Repair {

	public static final int MOST_SCENES = 7;
	private static final int USUAL_PLAYERS = 4;

	private final Handles handles;
	private final SheetRepair sheets;
	private final Scenery scenery;
	private final int players;

	public Repair(Rulesets rulesets, GameSystem game, WorldView world) {
		this.handles = Handles.of(world);
		this.sheets = new SheetRepair(rulesets, game);
		this.scenery = game.battlefield().scenery();
		this.players = world.campaign().players().isEmpty() ? USUAL_PLAYERS : world.campaign().players().size();
	}

	public static List<Question> questions(Answers.Questions raw) {
		return needed(Clean.list(raw.questions(), 5, question -> isBlank(question.question()) ? null
				: new Question(Clean.text(question.question(), Clean.SHORT), Clean.texts(question.suggestions(), 4, Clean.SHORT))));
	}

	public PersonDraft person(Answers.Person raw) {
		return new PersonDraft(needed(raw.name(), Clean.NAME), Clean.text(raw.role(), Clean.NAME), raw.group(),
				Clean.text(raw.wants(), Clean.SHORT), Clean.text(raw.fears(), Clean.SHORT), Clean.text(raw.look(), Clean.LONG),
				Clean.text(raw.voice(), Clean.LONG), Clean.spoken(needed(raw.hello(), Clean.LONG), Clean.LONG), lines(raw.ask()), lines(raw.push()),
				Clean.text(raw.never(), Clean.SHORT), sheets.repair(raw.sheet()),
				Clean.list(raw.skills(), 12, skill -> isBlank(skill.name()) || isBlank(skill.level()) ? null
						: new Skill(Clean.text(skill.name(), Clean.NAME), Clean.text(skill.level(), Clean.NAME))),
				Clean.list(raw.attacks(), 6, attack -> isBlank(attack.name()) ? null
						: new Attack(Clean.text(attack.name(), Clean.NAME), Clean.text(attack.effect(), Clean.SHORT))),
				Clean.text(raw.gear(), Clean.SHORT));
	}

	private static List<Line> lines(List<Answers.Line> raw) {
		return Clean.list(raw, 8, line -> isBlank(line.topic()) || isBlank(line.say()) ? null : line(line));
	}

	public static Line line(Answers.Line raw) {
		return new Line(Clean.text(raw.topic(), Clean.NAME), Clean.spoken(needed(raw.say(), Clean.LONG), Clean.LONG), Clean.text(raw.how(), Clean.SHORT));
	}

	public NewScene scene(Answers.Scene raw) {
		return scene(raw, handles.people(raw.people()), handles.secrets(raw.secrets()), true);
	}

	/** What the plan decided stands, because other scenes were written relying on it. */
	public NewScene scene(Answers.Scene raw, ScenePlan plan) {
		NewScene scene = scene(raw, plan.people(), plan.secrets(), plan.hasFight());
		return new NewScene(plan.name(), plan.place(), plan.mood(), scene.readAloud(), scene.lookCloser(), scene.notes(), scene.people(),
				scene.secrets(), scene.moments(), scene.fight());
	}

	private NewScene scene(Answers.Scene raw, List<UUID> people, List<UUID> secrets, boolean mayFight) {
		FightView fight = mayFight ? Clean.list(raw.fight(), 1, this::fight).stream().findFirst().orElse(null) : null;
		Stream<UUID> foes = fight == null ? Stream.empty() : fight.foes().stream().map(Foe::personId);
		return new NewScene(needed(raw.name(), Clean.NAME), Clean.text(raw.place(), Clean.SHORT), fitting(raw.mood(), scenery),
				needed(Clean.texts(raw.readAloud(), 10, Clean.LONG)),
				details(raw.lookCloser()), details(raw.notes()),
				Stream.concat(people.stream(), foes).distinct().toList(), secrets, Clean.texts(raw.moments(), 6, Clean.LONG), fight);
	}

	private static List<Detail> details(List<Answers.Detail> raw) {
		return Clean.list(raw, 8, detail -> isBlank(detail.what()) || isBlank(detail.text()) ? null
				: new Detail(Clean.text(detail.what(), Clean.NAME), Clean.text(detail.text(), Clean.LONG)));
	}

	private FightView fight(Answers.Fight raw) {
		if (raw.map() == null || isBlank(raw.begin())) {
			return null;
		}
		Battleground ground = Battleground.of(raw.map(), scenery);
		List<Foe> foes = Clean.list(raw.foes(), 12, foe -> foe(foe, ground));
		if (foes.isEmpty()) {
			return null;
		}
		return new FightView(Clean.text(raw.name(), Clean.NAME), Clean.text(raw.begin(), Clean.LONG), Clean.text(raw.plan(), Clean.LONG),
				Clean.text(raw.twist(), Clean.LONG),
				Clean.list(raw.endings(), 5, ending -> isBlank(ending.when()) || isBlank(ending.text()) ? null
						: new Ending(Clean.text(ending.when(), Clean.NAME), Clean.text(ending.text(), Clean.LONG))),
				ground.map(), foes, playerSpots(raw.playerSpots(), ground, foes));
	}

	private Foe foe(Answers.Foe raw, Battleground ground) {
		return handles.person(raw.person()).flatMap(person -> ground.place(raw.x(), raw.y())
				.map(spot -> new Foe(person, Clean.text(raw.name(), Clean.NAME), spot.x(), spot.y()))).orElse(null);
	}

	private List<Spot> playerSpots(List<Answers.Spot> raw, Battleground ground, List<Foe> foes) {
		List<Spot> spots = new ArrayList<>(Clean.list(raw, players, spot -> ground.place(spot.x(), spot.y()).orElse(null)));
		Spot near = spots.isEmpty() ? ground.farthestFrom(foes.stream().map(foe -> new Spot(foe.x(), foe.y())).toList()) : spots.getFirst();
		while (spots.size() < players) {
			Optional<Spot> next = ground.place(near.x(), near.y());
			if (next.isEmpty()) {
				break;
			}
			spots.add(next.get());
		}
		return List.copyOf(spots);
	}

	public SessionPlan plan(Answers.Plan raw) {
		return plan(raw, handles, scenery);
	}

	static SessionPlan plan(Answers.Plan raw, Handles handles, Scenery scenery) {
		return new SessionPlan(needed(raw.title(), Clean.NAME), Clean.text(raw.recap(), Clean.LONG), needed(raw.opening(), Clean.LONG),
				Clean.list(raw.timeline(), 12, hour -> isBlank(hour.at()) || isBlank(hour.what()) ? null
						: new Hour(Clean.text(hour.at(), Clean.NAME), Clean.text(hour.what(), Clean.SHORT))),
				needed(Clean.list(raw.scenes(), MOST_SCENES, scene -> isBlank(scene.name()) ? null
						: new ScenePlan(Clean.text(scene.name(), Clean.NAME), Clean.text(scene.place(), Clean.SHORT), fitting(scene.mood(), scenery),
								Clean.text(scene.idea(), Clean.LONG), handles.people(scene.people()), handles.secrets(scene.secrets()),
								Clean.text(scene.fight(), Clean.SHORT)))));
	}

	public static CueDraft cue(String prompt, Answers.Cue raw) {
		return new CueDraft(prompt, needed(raw.read(), Clean.LONG),
				Clean.list(raw.lines(), 4, line -> isBlank(line.who()) || isBlank(line.say()) ? null
						: new Spoken(Clean.text(line.who(), Clean.NAME), Clean.spoken(line.say(), Clean.LONG), Clean.text(line.how(), Clean.SHORT))),
				Clean.text(raw.note(), Clean.SHORT));
	}

	public List<Gap> gaps(Answers.Gaps raw, List<AtRisk> atRisk) {
		Stream<Gap> missable = atRisk.stream().map(risk -> missable(risk, raw.chances()));
		List<Gap> unanswered = Clean.list(raw.gaps(), 8, gap -> isBlank(gap.question()) ? null
				: new Gap(Clean.text(gap.question(), Clean.SHORT), Clean.text(gap.why(), Clean.LONG), Clean.text(gap.suggestion(), Clean.LONG)));
		return Stream.concat(unanswered.stream(), missable).toList();
	}

	/** Keeping a suggestion makes it part of the story, so the app never suggests a sentence of its own. */
	private Gap missable(AtRisk risk, List<Answers.Chance> chances) {
		String handle = handles.of(risk.secret().id());
		String suggestion = Clean.list(chances, 100, chance -> handle.equals(Handles.normal(chance.secret())) && !isBlank(chance.suggestion())
				? Clean.text(chance.suggestion(), Clean.LONG) : null).stream().findFirst().orElse("");
		String advice = suggestion.isEmpty() ? " Let it come out in one more scene, or give someone a line that hints at it." : "";
		String why = risk.scenes().isEmpty() ? "No scene in this session lets it come out."
				: "It can only come out in \"" + risk.scenes().getFirst().name() + "\". If they miss it there, it is gone.";
		return new Gap("How will they find out? " + risk.secret().text(), why + advice, suggestion);
	}

	public List<Move> moves(Answers.Aftermath raw) {
		return needed(Clean.list(raw.moves(), 8, move -> isBlank(move.text()) ? null
				: new Move(handles.person(move.person()).orElse(null), Clean.text(move.text(), Clean.LONG))));
	}

	private static Mood fitting(Mood mood, Scenery scenery) {
		return mood != null && scenery.moods().contains(mood.name()) ? mood : Mood.valueOf(scenery.moods().getFirst());
	}

	private static boolean isBlank(String text) {
		return Clean.text(text, Clean.LONG).isBlank();
	}

	static String needed(String raw, int longest) {
		String text = Clean.text(raw, longest);
		if (text.isBlank()) {
			throw WriterUnavailableException.unusable();
		}
		return text;
	}

	static <T> List<T> needed(List<T> list) {
		if (list.isEmpty()) {
			throw WriterUnavailableException.unusable();
		}
		return list;
	}
}
