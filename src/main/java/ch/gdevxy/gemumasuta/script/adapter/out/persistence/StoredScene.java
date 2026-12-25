package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.SessionView.BattleMap;
import ch.gdevxy.gemumasuta.script.SessionView.Detail;
import ch.gdevxy.gemumasuta.script.SessionView.Ending;
import ch.gdevxy.gemumasuta.script.SessionView.Foe;
import ch.gdevxy.gemumasuta.script.SessionView.Mood;
import ch.gdevxy.gemumasuta.script.SessionView.Spot;
import ch.gdevxy.gemumasuta.script.domain.Fight;
import ch.gdevxy.gemumasuta.script.domain.SceneText;
import java.util.List;
import java.util.UUID;

record StoredScene(String name, String place, Mood mood, List<String> readAloud, List<Detail> lookCloser, List<UUID> people,
		List<UUID> secrets, List<String> moments, StoredFight fight) {

	static StoredScene of(SceneText text) {
		return new StoredScene(text.name(), text.place(), text.mood(), text.readAloud(), text.lookCloser(), text.people(),
				text.secrets(), text.moments(), StoredFight.of(text.fight()));
	}

	SceneText toText() {
		return new SceneText(name, place, mood, readAloud, lookCloser, people, secrets, moments, fight == null ? null : fight.toFight());
	}

	record StoredFight(String name, String begin, String plan, String twist, List<Ending> endings, BattleMap map, List<Foe> foes,
			List<Spot> playerSpots) {

		static StoredFight of(Fight fight) {
			return fight == null ? null : new StoredFight(fight.name(), fight.begin(), fight.plan(), fight.twist(), fight.endings(),
					fight.map(), fight.foes(), fight.playerSpots());
		}

		Fight toFight() {
			return new Fight(name, begin, plan, twist, endings, map, foes, playerSpots);
		}
	}
}
