package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.domain.Fight;
import ch.gdevxy.gemumasuta.script.domain.SceneText;
import ch.gdevxy.gemumasuta.world.Track;
import java.util.List;
import java.util.UUID;

record StoredScene(String name, String place, Mood mood, Atmosphere atmosphere, List<String> readAloud, List<StoredDetail> lookCloser, List<StoredDetail> notes,
		List<UUID> people, List<UUID> secrets, List<String> moments, StoredFight fight, List<Track> music) {

	static StoredScene of(SceneText text) {
		return new StoredScene(text.name(), text.place(), text.mood(), text.atmosphere(), text.readAloud(),
				stored(text.lookCloser()), stored(text.notes()), text.people(),
				text.secrets(), text.moments(), text.fight() == null ? null : StoredFight.of(text.fight()), text.music());
	}

	SceneText toText() {
		return new SceneText(name, place, mood, atmosphere, Missing.toList(readAloud),
				details(lookCloser), details(notes),
				Missing.toList(people), Missing.toList(secrets), Missing.toList(moments), fight == null ? null : fight.toFight(), Missing.toList(music));
	}

	private static List<StoredDetail> stored(List<Detail> details) {
		return details.stream().map(detail -> new StoredDetail(detail.what(), detail.text())).toList();
	}

	private static List<Detail> details(List<StoredDetail> stored) {
		return Missing.toList(stored, detail -> new Detail(detail.what, detail.text));
	}

	record StoredDetail(String what, String text) {
	}
}
