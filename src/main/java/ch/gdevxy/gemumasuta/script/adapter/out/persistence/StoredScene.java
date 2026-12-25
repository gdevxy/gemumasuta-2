package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.domain.Fight;
import ch.gdevxy.gemumasuta.script.domain.SceneText;
import java.util.List;
import java.util.UUID;

record StoredScene(String name, String place, Mood mood, List<String> readAloud, List<StoredDetail> lookCloser,
		List<UUID> people, List<UUID> secrets, List<String> moments, StoredFight fight) {

	static StoredScene of(SceneText text) {
		return new StoredScene(text.name(), text.place(), text.mood(), text.readAloud(),
				text.lookCloser().stream().map(detail -> new StoredDetail(detail.what(), detail.text())).toList(), text.people(),
				text.secrets(), text.moments(), text.fight() == null ? null : StoredFight.of(text.fight()));
	}

	SceneText toText() {
		return new SceneText(name, place, mood, Missing.toList(readAloud),
				Missing.toList(lookCloser, detail -> new Detail(detail.what, detail.text)),
				Missing.toList(people), Missing.toList(secrets), Missing.toList(moments), fight == null ? null : fight.toFight());
	}

	record StoredDetail(String what, String text) {
	}
}
