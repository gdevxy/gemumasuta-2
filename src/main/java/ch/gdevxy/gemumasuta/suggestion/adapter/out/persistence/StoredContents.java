package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonInclude.Include;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * @param language of a new story, missing when nobody chose one
 * @param changes missing when it brings something new
 */
record StoredContents(StoredStory story, List<StoredPerson> people, List<StoredSecret> secrets, StoredSession session,
		List<StoredScene> scenes, Map<String, UUID> names, @JsonInclude(Include.NON_NULL) Language language,
		@JsonInclude(Include.NON_EMPTY) List<StoredChange> changes) {

	StoredContents {
		names = names == null ? Map.of() : names;
	}

	static StoredContents of(Contents contents, Map<String, UUID> names, Language language) {
		return new StoredContents(contents.story() == null ? null : StoredStory.of(contents.story()),
				contents.people().stream().map(StoredPerson::of).toList(),
				contents.secrets().stream().map(secret -> new StoredSecret(secret.id(), secret.text())).toList(),
				contents.session() == null ? null : StoredSession.of(contents.session()),
				contents.scenes().stream().map(StoredScene::of).toList(), names, language,
				contents.changes().stream().map(StoredChange::of).toList());
	}

	Contents toContents() {
		return new Contents(story == null ? null : story.toHead(), Missing.toList(people, StoredPerson::toPerson),
				Missing.toList(secrets, secret -> new SecretView(secret.id, Missing.asEmpty(secret.text))),
				session == null ? null : session.toHead(), Missing.toList(scenes, StoredScene::toScene),
				Missing.toList(changes, StoredChange::toChange));
	}

	record StoredStory(String title, String premise, String tone) {

		static StoredStory of(StoryHead story) {
			return new StoredStory(story.title(), story.premise(), story.tone());
		}

		StoryHead toHead() {
			return new StoryHead(Missing.asEmpty(title), Missing.asEmpty(premise), Missing.asEmpty(tone));
		}
	}

	record StoredSecret(UUID id, String text) {
	}

	record StoredSession(String title, String recap, String opening, List<StoredHour> timeline) {

		static StoredSession of(SessionHead session) {
			return new StoredSession(session.title(), session.recap(), session.opening(),
					session.timeline().stream().map(hour -> new StoredHour(hour.at(), hour.what())).toList());
		}

		SessionHead toHead() {
			return new SessionHead(Missing.asEmpty(title), Missing.asEmpty(recap), Missing.asEmpty(opening),
					Missing.toList(timeline, hour -> new Hour(Missing.asEmpty(hour.at), Missing.asEmpty(hour.what))));
		}
	}

	record StoredHour(String at, String what) {
	}
}
