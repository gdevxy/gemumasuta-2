package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.domain.Session;
import ch.gdevxy.gemumasuta.script.domain.SessionHead;
import java.util.List;
import java.util.UUID;

record StoredSession(String title, String recap, String opening, List<StoredHour> timeline, List<UUID> sceneOrder) {

	static StoredSession of(Session session) {
		var head = session.head();
		return new StoredSession(head.title(), head.recap(), head.opening(),
				head.timeline().stream().map(hour -> new StoredHour(hour.at(), hour.what())).toList(), session.sceneOrder());
	}

	SessionHead toHead() {
		return new SessionHead(title, recap, opening, Missing.toList(timeline, hour -> new Hour(hour.at, hour.what)));
	}

	List<UUID> order() {
		return Missing.toList(sceneOrder);
	}

	record StoredHour(String at, String what) {
	}
}
