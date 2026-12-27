package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.SequencedSet;
import java.util.Set;
import java.util.UUID;
import lombok.Getter;
import lombok.experimental.Accessors;

/** A session as it is being played: where the players are, what they know, and what happened, told in plain sentences. */
@Getter
@Accessors(fluent = true)
public final class Evening {

	private static final int MOST_CUES = 300;
	private static final int MOST_ENTRIES = 1_000;

	private final UUID id;
	private final GmId owner;
	private final CampaignId campaign;
	private final SessionId session;
	private UUID currentScene;
	private final SequencedSet<UUID> visited;
	private int hour;
	private final Map<UUID, Integer> readUpTo;
	private final SequencedSet<UUID> learned;
	private final List<Cue> cues;
	private final List<LogEntry> log;
	private UUID battle;

	public Evening(UUID id, GmId owner, CampaignId campaign, SessionId session, State state) {
		this.id = id;
		this.owner = owner;
		this.campaign = campaign;
		this.session = session;
		this.currentScene = state.currentScene();
		this.visited = new LinkedHashSet<>(state.visited());
		this.hour = state.hour();
		this.readUpTo = new LinkedHashMap<>(state.readUpTo());
		this.learned = new LinkedHashSet<>(state.learned());
		this.cues = new ArrayList<>(state.cues());
		this.log = new ArrayList<>(state.log());
		this.battle = state.battle();
	}

	public static Evening begin(GmId owner, CampaignId campaign, SessionId session) {
		return new Evening(UUID.randomUUID(), owner, campaign, session,
				new State(null, List.of(), 0, Map.of(), List.of(), List.of(), List.of(), null));
	}

	public State state() {
		return new State(currentScene, List.copyOf(visited), hour, Map.copyOf(readUpTo), List.copyOf(learned), List.copyOf(cues),
				List.copyOf(log), battle);
	}

	public void enter(SceneView scene) {
		currentScene = scene.id();
		if (visited.add(scene.id())) {
			tell("They came to " + (scene.name().isBlank() ? "a place without a name" : scene.name()));
		}
	}

	public void readUpTo(SceneView scene, int paragraphs) {
		if (paragraphs < 0 || paragraphs > scene.readAloud().size()) {
			throw new InvalidInputException("This scene has %d paragraphs to read.".formatted(scene.readAloud().size()));
		}
		readUpTo.put(scene.id(), paragraphs);
	}

	public void moveClockTo(int newHour, Story story) {
		if (newHour < 0 || newHour > story.lastHour()) {
			throw new InvalidInputException("The timeline does not go that far.");
		}
		hour = newHour;
	}

	/** @param known what the players learned in any session, which is no news */
	public void learn(UUID secret, Story story, Set<UUID> known) {
		var text = story.secret(secret).text();
		if (!known.contains(secret) && learned.add(secret)) {
			log.add(new LogEntry(Sentence.of("They learned: " + text.strip()), secret));
		}
	}

	/** @return false when this evening did not reveal it */
	public boolean unlearn(UUID secret) {
		log.removeIf(entry -> entry.about() != null && entry.about().equals(secret));
		return learned.remove(secret);
	}

	public void improvise(SceneView scene, Improvisation words) {
		if (cues.size() >= MOST_CUES) {
			throw new InvalidInputException("There are too many improvised texts. Remove some first.");
		}
		cues.add(new Cue(UUID.randomUUID(), scene.id(), words, false));
	}

	/** @return what the campaign should remember from now on */
	public Optional<String> keep(UUID cueId) {
		var cue = cue(cueId);
		if (cue.kept()) {
			return Optional.empty();
		}
		cues.set(cues.indexOf(cue), cue.keep());
		tell(cue.words().asItHappened());
		return Optional.of(cue.words().note()).filter(note -> !note.isEmpty());
	}

	/** They took it. Doing it again changes nothing. */
	public void keepFind(UUID cueId, UUID findId) {
		var cue = cue(cueId);
		var find = cue.find(findId);
		if (!find.kept()) {
			cues.set(cues.indexOf(cue), cue.with(find.keep()));
			tell(find.asItHappened());
		}
	}

	private Cue cue(UUID id) {
		return cues.stream().filter(cue -> cue.id().equals(id)).findFirst().orElseThrow(() -> new NotFoundException("Text"));
	}

	public void discard(UUID cueId) {
		cues.removeIf(cue -> cue.id().equals(cueId));
	}

	public void note(String text) {
		var note = Inputs.requiredText("The note", text, 3_000);
		if (log.size() >= MOST_ENTRIES) {
			throw new InvalidInputException("The log of this evening is full.");
		}
		log.add(LogEntry.of(note));
	}

	public void fight(Battle started, SceneView scene) {
		battle = started.id();
		var name = scene.fight().name().isBlank() ? scene.name() : scene.fight().name();
		tell(name.isBlank() ? "A fight broke out" : "A fight broke out: " + name);
	}

	public void endFight(String ending) {
		battle = null;
		var how = Inputs.text("The ending", ending, 3_000);
		tell(how.isEmpty() ? "The fight was over" : "How the fight ended: " + how);
	}

	private void tell(String sentence) {
		if (!sentence.isEmpty()) {
			log.add(LogEntry.of(Sentence.of(sentence)));
		}
	}

	/** Everything that changes during the evening. */
	public record State(UUID currentScene, List<UUID> visited, int hour, Map<UUID, Integer> readUpTo, List<UUID> learned,
			List<Cue> cues, List<LogEntry> log, UUID battle) {
	}
}
