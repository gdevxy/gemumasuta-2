package ch.gdevxy.gemumasuta.world;

import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.Language;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Everything true in a campaign. Mirrors {@code World} in frontend/src/api/contract.ts. */
public record WorldView(CampaignView campaign, List<PersonView> people, List<SecretView> secrets, List<FactView> facts) {

	/**
	 * @param language what the story is written in, null when nobody chose
	 * @param music for any scene
	 */
	public record CampaignView(CampaignId id, GameKey game, Language language, String title, String premise, String tone,
			List<PlayerView> party, List<Track> music, long version) {

		/** A story nobody chose music for. */
		public CampaignView(CampaignId id, GameKey game, Language language, String title, String premise, String tone, List<PlayerView> party, long version) {
			this(id, game, language, title, premise, tone, party, List.of(), version);
		}

		/** What they are called. Leaves out whoever has no name yet. */
		@JsonProperty
		public List<String> players() {
			return party.stream().map(PlayerView::name).filter(name -> !name.isEmpty()).toList();
		}
	}

	/** @param name empty while nobody wrote one */
	public record PlayerView(UUID id, String name, UUID portraitId) {

		/** Neither a name nor a face: a line somebody added and never filled in. */
		public boolean blank() {
			return name.isEmpty() && portraitId == null;
		}
	}

	/**
	 * @param group true for a kind of person met several at a time, such as a guard
	 * @param source the page of a book they come from, null for everybody else and when the game master no longer has the book
	 */
	public record PersonView(UUID id, String name, String role, boolean group, String wants, String fears, String look,
			String voice, String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet,
			List<Skill> skills, List<Attack> attacks, String gear, UUID portraitId, PageRef source, long version) {

		/** For somebody who may not know which books the game master has. */
		public PersonView withoutSource() {
			return new PersonView(id, name, role, group, wants, fears, look, voice, hello, ask, push, never, sheet, skills, attacks, gear, portraitId, null, version);
		}
	}

	/** Exact words for a topic, and how to say them. */
	public record Line(String topic, String say, String how) {
	}

	/** @param level in the notation of the game, such as "13" or "9, 11 in crowds" */
	public record Skill(String name, String level) {
	}

	public record Attack(String name, String effect) {
	}

	public record SecretView(UUID id, String text) {
	}

	public record FactView(UUID id, String text, Origin origin) {
	}

	public enum Origin { WRITTEN, FOLLOWS, INVENTED }
}
