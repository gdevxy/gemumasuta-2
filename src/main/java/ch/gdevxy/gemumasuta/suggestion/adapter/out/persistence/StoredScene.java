package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import java.util.List;
import java.util.UUID;

record StoredScene(String name, String place, Mood mood, List<String> readAloud, List<StoredDetail> lookCloser, List<StoredDetail> notes,
		List<UUID> people, List<UUID> secrets, List<String> moments, StoredFight fight) {

	static StoredScene of(NewScene scene) {
		return new StoredScene(scene.name(), scene.place(), scene.mood(), scene.readAloud(), stored(scene.lookCloser()), stored(scene.notes()),
				scene.people(), scene.secrets(), scene.moments(), scene.fight() == null ? null : StoredFight.of(scene.fight()));
	}

	NewScene toScene() {
		return new NewScene(Missing.asEmpty(name), Missing.asEmpty(place), mood, Missing.asEmpty(readAloud), details(lookCloser),
				details(notes), Missing.asEmpty(people), Missing.asEmpty(secrets), Missing.asEmpty(moments),
				fight == null ? null : fight.toFight());
	}

	private static List<StoredDetail> stored(List<Detail> details) {
		return details.stream().map(detail -> new StoredDetail(detail.what(), detail.text())).toList();
	}

	private static List<Detail> details(List<StoredDetail> stored) {
		return Missing.toList(stored, detail -> new Detail(Missing.asEmpty(detail.what), Missing.asEmpty(detail.text)));
	}

	record StoredDetail(String what, String text) {
	}
}
