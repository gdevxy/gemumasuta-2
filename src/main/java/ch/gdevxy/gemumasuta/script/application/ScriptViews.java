package ch.gdevxy.gemumasuta.script.application;

import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.domain.Cast;
import ch.gdevxy.gemumasuta.script.domain.Fight;
import ch.gdevxy.gemumasuta.script.domain.Scene;
import ch.gdevxy.gemumasuta.script.domain.SceneText;
import ch.gdevxy.gemumasuta.script.domain.Session;
import java.util.List;

final class ScriptViews {

	private ScriptViews() {
	}

	static SessionView of(Session session, List<Scene> scenes, Cast cast) {
		var head = session.head();
		return new SessionView(session.id(), session.campaign(), session.number(), head.title(), head.recap(), head.opening(),
				head.timeline(), scenes.stream().map(scene -> of(scene, cast)).toList(), session.version());
	}

	static SceneView of(Scene scene, Cast cast) {
		var text = cast.onlyKnown(scene.text());
		return new SceneView(scene.id(), text.name(), text.place(), text.mood(), text.atmosphere(), scene.picture(), text.readAloud(), text.lookCloser(), text.notes(),
				text.people(), text.secrets(), text.moments(), of(text.fight()), text.music(), scene.version());
	}

	static NewScene draftOf(SceneText text) {
		return new NewScene(text.name(), text.place(), text.mood(), text.atmosphere(), text.readAloud(), text.lookCloser(), text.notes(),
				text.people(), text.secrets(), text.moments(), of(text.fight()), text.music());
	}

	private static FightView of(Fight fight) {
		return fight == null ? null : new FightView(fight.name(), fight.begin(), fight.plan(), fight.twist(), fight.endings(),
				fight.map(), fight.foes(), fight.playerSpots());
	}
}
