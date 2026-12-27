package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * What an assistant wrote, waiting for the game master to decide.
 *
 * @param language of a new story, null when nobody chose one, and for whatever belongs to an existing story
 * @param campaign null for a new story
 * @param session null unless a scene is meant for it
 * @param names what the assistant calls the people and secrets brought along, so that it can refer to them later
 * @param from the assistant
 */
public record Suggestion(SuggestionId id, GmId gm, Kind kind, GameKey game, Language language, CampaignId campaign, SessionId session,
		Contents contents, Map<String, UUID> names, String from, Instant at, long version) {

	/** About four times the longest ready-made story. */
	static final int LONGEST = 175_000;

	public static Suggestion arrived(GmId gm, Meant meant, Language language, Parcel parcel, Known known, String from, Instant at) {
		var unpacking = new Unpacking(Contents.EMPTY, Map.of(), known);
		var contents = unpacking.unpack(parcel == null ? Parcel.EMPTY : parcel);
		return new Suggestion(SuggestionId.random(), gm, meant.kind(), meant.game(), language, meant.campaign(), meant.session(),
				contents, unpacking.names(), from, at, 1).checked();
	}

	public Suggestion add(Parcel parcel, Known known) {
		if (!kind.grows()) {
			throw new InvalidInputException("Only a suggested story or session can still be added to. Suggest this on its own");
		}
		var unpacking = new Unpacking(contents, names, known);
		var grown = unpacking.unpack(parcel == null ? Parcel.EMPTY : parcel);
		if (grown.equals(contents)) {
			throw new InvalidInputException("There is nothing to add. Bring people, secrets or scenes");
		}
		return new Suggestion(id, gm, kind, game, language, campaign, session, grown, unpacking.names(), from, at, version + 1).checked();
	}

	public Suggestion with(Contents tidy) {
		return new Suggestion(id, gm, kind, game, language, campaign, session, tidy, names, from, at, version);
	}

	public void checkRead(long readVersion) {
		if (readVersion != version) {
			throw new StaleVersionException("The suggestion");
		}
	}

	public String title() {
		return switch (kind) {
			case STORY -> contents.story().title();
			case SESSION -> contents.session().title();
			case SCENE -> contents.scenes().getFirst().name();
			case PERSON -> contents.people().getFirst().name();
		};
	}

	/** Somebody or something it refers to was removed since, and will be left out. */
	public boolean isIncomplete(Known known) {
		return !contents.isCompleteWith(known);
	}

	public int length() {
		return contents.toString().length() + names.toString().length();
	}

	private Suggestion checked() {
		contents.check(kind);
		if (length() > LONGEST) {
			throw new InvalidInputException("The suggestion is too long: %d characters, and %d is the most. Suggest the rest on its own"
					.formatted(length(), LONGEST));
		}
		return this;
	}
}
