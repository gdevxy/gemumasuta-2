package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.suggestion.domain.Change;
import ch.gdevxy.gemumasuta.suggestion.domain.Entry;
import ch.gdevxy.gemumasuta.suggestion.domain.Field;
import ch.gdevxy.gemumasuta.suggestion.domain.Rows;
import ch.gdevxy.gemumasuta.suggestion.domain.Subject;
import ch.gdevxy.gemumasuta.suggestion.domain.Target;
import java.util.List;
import java.util.UUID;

/** @param entries marks of the list it was in, {@code entry} the number in it. Both null when it is about more or less than one entry */
record StoredChange(UUID id, StoredTarget target, Field field, Integer entry, List<String> entries, List<List<String>> before, List<List<String>> after,
		Boolean unread, String reason) {

	static StoredChange of(Change change) {
		var entry = change.entry();
		return new StoredChange(change.id(), StoredTarget.of(change.target()), change.field(), entry == null ? null : entry.at(), entry == null ? null : entry.all(),
				change.before().all(), change.after().all(), change.unread(), change.reason());
	}

	Change toChange() {
		return new Change(id, target.toTarget(), field, entry == null ? null : new Entry(entry, entries), new Rows(Missing.asEmpty(before)),
				new Rows(Missing.asEmpty(after)), Boolean.TRUE.equals(unread), Missing.asEmpty(reason));
	}

	record StoredTarget(Subject subject, UUID id, UUID session, String name) {

		static StoredTarget of(Target target) {
			return new StoredTarget(target.subject(), target.id(), target.session() == null ? null : target.session().value(), target.name());
		}

		Target toTarget() {
			return new Target(subject, id, session == null ? null : new SessionId(session), Missing.asEmpty(name));
		}
	}
}
