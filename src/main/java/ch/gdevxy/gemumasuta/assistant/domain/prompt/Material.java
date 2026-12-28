package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import static ch.gdevxy.gemumasuta.assistant.domain.prompt.Quoted.safe;

import ch.gdevxy.gemumasuta.assistant.domain.Handles;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan;
import ch.gdevxy.gemumasuta.assistant.domain.SessionPlan.ScenePlan;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.Dossier.Weight;
import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.EveningView.Cue;
import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.Collection;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** The whole story as text, with short handles in place of ids. */
final class Material {

	private final Story story;
	private final Handles handles;
	private final UUID here;
	private final Collection<UUID> present;

	private Material(Story story, UUID here, Collection<UUID> present) {
		this.story = story;
		this.handles = Handles.of(story.world());
		this.here = here;
		this.present = present;
	}

	static String everything(Story story, int room) {
		return new Material(story, null, List.of()).render(room);
	}

	/** @param present the people whose words matter most right now */
	static String at(Story story, SceneView scene, Collection<UUID> present, int room) {
		return new Material(story, scene.id(), present).render(room);
	}

	static String around(Story story, Collection<UUID> present, int room) {
		return new Material(story, null, present).render(room);
	}

	private String render(int room) {
		Dossier dossier = new Dossier();
		var campaign = story.world().campaign();
		dossier.add("<story>\n");
		dossier.add("Title: " + safe(campaign.title()) + "\nPremise: " + safe(campaign.premise()) + "\nTone: " + safe(campaign.tone())
				+ "\nThe players' characters: " + (campaign.players().isEmpty() ? "not named yet" : safe(String.join(", ", campaign.players())))
				+ "\n\nPEOPLE\n");
		story.world().people().forEach(person -> add(dossier, person));
		dossier.add("\nSECRETS\n");
		story.world().secrets().forEach(secret -> dossier.add(handle(secret.id())
				+ (story.learned(secret.id()) ? " (The players know this.) " : " (The players do not know this.) ") + safe(secret.text()) + "\n"));
		dossier.add("\nALSO TRUE\n");
		story.world().facts().forEach(fact -> dossier.add(Weight.PAST, "- " + safe(fact.text()) + "\n"));
		story.session().ifPresent(session -> add(dossier, session));
		dossier.add("</story>\n");
		story.evening().ifPresent(evening -> addPlayed(dossier, evening));
		return dossier.render(room);
	}

	private void add(Dossier dossier, PersonView person) {
		boolean near = present.contains(person.id());
		String who = "\n" + handle(person.id()) + " " + safe(person.name()) + ", " + safe(person.role())
				+ (person.group() ? " (a kind of person, met several at a time)" : "") + "\n";
		dossier.add(near ? Weight.ESSENTIAL : appears(person) ? Weight.PEOPLE_ELSEWHERE : Weight.STRANGERS, who + told("Wants", person.wants()) + told("Fears", person.fears()) + told("Looks like", person.look())
				+ told("Talks like", person.voice()) + told("Never admits", person.never()), who);
		dossier.add(near ? Weight.ESSENTIAL : Weight.WORDS_OF_THE_ABSENT, told("First words", person.hello())
				+ lines("If asked about", person.ask()) + lines("When it gets serious:", person.push()));
		dossier.add(near ? Weight.ESSENTIAL : Weight.DETAIL_ELSEWHERE, told("Carries", person.gear())
				+ told("Sheet", person.sheet().entrySet().stream().map(value -> value.getKey() + " " + value.getValue()).collect(Collectors.joining(", ")))
				+ told("Skills", person.skills().stream().map(skill -> skill.name() + " " + skill.level()).collect(Collectors.joining(", ")))
				+ told("Attacks", person.attacks().stream().map(attack -> attack.name() + " " + attack.effect()).collect(Collectors.joining(", "))));
	}

	private boolean appears(PersonView person) {
		return story.scenes().stream().anyMatch(scene -> scene.people().contains(person.id()));
	}

	private static String lines(String when, List<Line> lines) {
		return lines.stream().map(line -> when + " " + safe(line.topic()) + ": \"" + safe(line.say()) + "\""
				+ (line.how().isBlank() ? "" : " (" + safe(line.how()) + ")") + "\n").collect(Collectors.joining());
	}

	private void add(Dossier dossier, SessionView session) {
		dossier.add("\nSESSION " + session.number() + ": " + safe(session.title()) + "\n" + told("Told at the start", session.recap())
				+ told("Opening", session.opening()) + "What happens if the players do nothing:\n" + timeline(session.timeline()) + "\nSCENES\n");
		session.scenes().forEach(scene -> add(dossier, scene));
	}

	private void add(Dossier dossier, SceneView scene) {
		boolean near = scene.id().equals(here);
		dossier.add("\nScene: " + safe(scene.name()) + ", " + safe(scene.place()) + (near ? " (THEY ARE HERE NOW)" : story.visited(scene.id()) ? " (visited)" : "")
				+ "\n" + outside(scene.atmosphere()) + told("People", handles(scene.people())) + told("Can come out here", handles(scene.secrets())));
		dossier.add(near ? Weight.ESSENTIAL : Weight.TEXT_ELSEWHERE, readAloud(scene)
				+ scene.lookCloser().stream().map(detail -> "If they look at " + safe(detail.what()) + ": " + safe(detail.text()) + "\n")
						.collect(Collectors.joining())
				+ scene.notes().stream().map(note -> "Only the game master knows, " + safe(note.what()) + ": " + safe(note.text()) + "\n")
						.collect(Collectors.joining()));
		dossier.add(near ? Weight.ESSENTIAL : Weight.DETAIL_ELSEWHERE, scene.moments().stream().map(moment -> "Small event: " + safe(moment) + "\n")
				.collect(Collectors.joining()) + (scene.fight() == null ? "" : fight(scene.fight())));
	}

	private String readAloud(SceneView scene) {
		if (story.evening().isEmpty()) {
			return told("Read aloud", String.join(" ", scene.readAloud()));
		}
		int upTo = Math.clamp(story.evening().get().readUpTo().getOrDefault(scene.id(), 0), 0, scene.readAloud().size());
		return told("The players have heard", String.join(" ", scene.readAloud().subList(0, upTo)))
				+ told("Not read to them yet", String.join(" ", scene.readAloud().subList(upTo, scene.readAloud().size())));
	}

	private static String fight(FightView fight) {
		return told("Possible fight", fight.name() + ". " + fight.begin() + " " + fight.plan() + " " + fight.twist())
				+ fight.endings().stream().map(ending -> told("Ends when " + safe(ending.when()), ending.text())).collect(Collectors.joining());
	}

	private void addPlayed(Dossier dossier, EveningView evening) {
		dossier.add("<played>\n" + story.session().map(session -> clock(session.timeline(), evening.hour())).orElse("") + "What happened, in order:\n");
		evening.log().forEach(entry -> dossier.add(Weight.PAST, "- " + safe(entry) + "\n"));
		evening.cues().stream().filter(Cue::kept).forEach(cue -> dossier.add(Weight.PAST, happened(cue)));
		dossier.add("</played>\n");
	}

	private static String clock(List<Hour> timeline, int hour) {
		return hour < 0 || hour >= timeline.size() ? ""
				: "It is now " + safe(timeline.get(hour).at()) + ". Everything later in the session's timeline has not happened.\n";
	}

	private static String happened(Cue cue) {
		return "- " + safe(cue.prompt()) + ": " + safe(cue.read()) + cue.lines().stream()
				.map(line -> " " + safe(line.who()) + " said: \"" + safe(line.say()) + "\"").collect(Collectors.joining())
				+ (cue.note().isBlank() ? "" : " (Since then: " + safe(cue.note()) + ")")
				+ (cue.finds().isEmpty() ? "" : " (There to be taken: " + cue.finds().stream().map(find -> safe(find.name() + " " + find.amount()))
						.collect(Collectors.joining(", ")) + ")") + "\n";
	}

	/** Every scene of a session being written, so that each one fits the others. */
	static String plan(Story story, SessionPlan plan) {
		Handles handles = Handles.of(story.world());
		return "<plan>\nThe session being written: " + safe(plan.title()) + "\n" + told("Opening", plan.opening()) + timeline(plan.timeline())
				+ IntStream.range(0, plan.scenes().size()).mapToObj(index -> planned(index + 1, plan.scenes().get(index), handles))
						.collect(Collectors.joining()) + "</plan>\n";
	}

	private static String planned(int number, ScenePlan scene, Handles handles) {
		return "Scene " + number + ": " + safe(scene.name()) + ", " + safe(scene.place()) + "\n" + outside(scene.atmosphere()) + told("Idea", scene.idea())
				+ told("People", scene.people().stream().map(handles::of).collect(Collectors.joining(", ")))
				+ told("Must be able to come out here", scene.secrets().stream().map(handles::of).collect(Collectors.joining(", ")))
				+ told("Fight", scene.fight());
	}

	private static String outside(Atmosphere atmosphere) {
		return atmosphere == null ? "" : told("Outside", Stream.of(atmosphere.time(), atmosphere.season(), atmosphere.weather())
				.filter(Objects::nonNull).map(Enum::name).collect(Collectors.joining(", ")));
	}

	private static String timeline(List<Hour> timeline) {
		return timeline.stream().map(hour -> safe(hour.at()) + " " + safe(hour.what()) + "\n").collect(Collectors.joining());
	}

	private static String told(String label, String text) {
		return text == null || text.isBlank() ? "" : label + ": " + safe(text) + "\n";
	}

	private String handles(List<UUID> ids) {
		return ids.stream().map(handles::of).collect(Collectors.joining(", "));
	}

	private String handle(UUID id) {
		return "[" + handles.of(id) + "]";
	}
}
