package ch.gdevxy.gemumasuta.samples.domain;

import static java.util.stream.Collectors.toMap;

import ch.gdevxy.gemumasuta.samples.domain.Story.Fight;
import ch.gdevxy.gemumasuta.samples.domain.Story.Person;
import ch.gdevxy.gemumasuta.samples.domain.Story.Scene;
import ch.gdevxy.gemumasuta.samples.domain.Story.Secret;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

/** One GM's copy of a story, in which every handle became an id of its own. */
public final class StoryCopy {

	private static final Language WRITTEN_IN = Language.ENGLISH;

	private final Story story;
	private final Map<String, UUID> people;
	private final Map<String, UUID> secrets;

	public StoryCopy(Story story) {
		this.story = story;
		this.people = freshIds(story.campaign().people(), Person::id);
		this.secrets = freshIds(story.campaign().secrets(), Secret::id);
	}

	public NewWorld world() {
		var campaign = story.campaign();
		return new NewWorld(story.game(), WRITTEN_IN, campaign.title(), campaign.premise(), campaign.tone(), campaign.players(),
				campaign.people().stream().map(this::copy).toList(),
				campaign.secrets().stream().map(secret -> new SecretView(secrets.get(secret.id()), secret.text())).toList());
	}

	public NewSession session(CampaignId campaign) {
		var session = story.session();
		return new NewSession(campaign, session.title(), session.recap(), session.opening(), session.timeline(),
				session.scenes().stream().map(this::copy).toList());
	}

	private NewPerson copy(Person person) {
		return new NewPerson(people.get(person.id()), person.name(), person.role(), person.group(), person.wants(),
				person.fears(), person.look(), person.voice(), person.hello(), person.ask(), person.push(),
				person.never(), person.sheet(), person.skills(), person.attacks(), person.gear());
	}

	private NewScene copy(Scene scene) {
		return new NewScene(scene.name(), scene.place(), scene.mood(), scene.atmosphere(), scene.readAloud(), scene.lookCloser(), scene.notes(),
				scene.people().stream().map(people::get).toList(), scene.secrets().stream().map(secrets::get).toList(),
				scene.moments(), scene.fight() == null ? null : copy(scene.fight()));
	}

	private FightView copy(Fight fight) {
		return new FightView(fight.name(), fight.begin(), fight.plan(), fight.twist(), fight.endings(), fight.map(),
				fight.foes().stream().map(foe -> new Foe(people.get(foe.person()), foe.name(), foe.x(), foe.y())).toList(),
				fight.playerSpots());
	}

	private static <T> Map<String, UUID> freshIds(List<T> things, Function<T, String> handle) {
		return things.stream().collect(toMap(handle, _ -> UUID.randomUUID()));
	}
}
