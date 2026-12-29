package ch.gdevxy.gemumasuta.suggestion.application;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.suggestion.domain.Delivery;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Known;
import ch.gdevxy.gemumasuta.suggestion.domain.Meant;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import ch.gdevxy.gemumasuta.suggestion.domain.Review;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestions;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Where assistants hand in what they suggest. What does not fit is refused with words that help them correct it. */
@Service
@Transactional
@RequiredArgsConstructor
public class Arrival {

	private static final int LONGEST_NAME = 200;

	private final Suggestions suggestions;
	private final Worlds worlds;
	private final Scripts scripts;
	private final Rulesets rulesets;
	private final KnownStories stories;
	private final Fitting fitting;

	/**
	 * @param language null when the assistant did not say
	 * @param usual what the game master usually plays in, null when they never chose. It counts when the assistant did not say
	 */
	public Suggestion story(GmId gm, String from, GameKey game, Language language, Language usual, Parcel parcel) {
		checkOffered(game);
		return arrive(gm, from, new Meant(Kind.STORY, game, language, null, null), language == null ? usual : language, parcel, Known.NOTHING);
	}

	public Suggestion session(GmId gm, String from, CampaignId story, Parcel parcel) {
		return arriveIn(viewToExtend(gm, story), gm, from, Kind.SESSION, null, parcel);
	}

	public Suggestion scene(GmId gm, String from, SessionId session, Parcel parcel) {
		scripts.hold(gm, session);
		return arriveIn(viewToExtend(gm, scripts.view(gm, session).campaignId()), gm, from, Kind.SCENE, session, parcel);
	}

	public Suggestion person(GmId gm, String from, CampaignId story, Parcel parcel) {
		return arriveIn(viewToExtend(gm, story), gm, from, Kind.PERSON, null, parcel);
	}

	/** Everything the assistant would change in one story, as one suggestion. */
	public Suggestion changes(GmId gm, String from, CampaignId story, Review review) {
		var world = viewToExtend(gm, story);
		var game = world.campaign().game();
		var meant = new Meant(Kind.CHANGES, game, null, story, null);
		return arrive(gm, meant, review, () -> {
			var changes = review.against(stories.whole(gm, world)).stream()
					.flatMap(revision -> revision.changesTo(fitting.fit(game, revision.then())).stream()).toList();
			return Suggestion.arrived(gm, meant, changes, named(from), now());
		});
	}

	/** Adds to a story or session that still waits. Sending the same addition again changes nothing. */
	public Suggestion add(GmId gm, SuggestionId to, Parcel parcel) {
		suggestions.reserve(gm);
		var waiting = suggestions.lock(gm, to).orElseThrow(() -> new NotFoundException("Suggestion"));
		if (suggestions.wasAdded(waiting, parcel)) {
			return waiting;
		}
		var grown = fitted(waiting.add(parcel, stories.knownTo(gm, waiting)));
		suggestions.load(gm).checkRoomFor(grown.length() - waiting.length());
		suggestions.update(grown, parcel);
		return grown;
	}

	/**
	 * Reserves the campaign before looking whether it still exists. If its removal was committed by then, nothing is
	 * found. If not, the clean-up runs after this transaction and removes the new suggestion too.
	 */
	private WorldView viewToExtend(GmId gm, CampaignId story) {
		suggestions.reserve(story);
		return worlds.view(gm, story);
	}

	private Suggestion arriveIn(WorldView story, GmId gm, String from, Kind kind, SessionId session, Parcel parcel) {
		var campaign = story.campaign();
		return arrive(gm, from, new Meant(kind, campaign.game(), null, campaign.id(), session), null, parcel, KnownStories.knownIn(story));
	}

	private Suggestion arrive(GmId gm, String from, Meant meant, Language language, Parcel parcel, Known known) {
		return arrive(gm, meant, parcel, () -> fitted(Suggestion.arrived(gm, meant, language, parcel, known, named(from), now())));
	}

	private Suggestion arrive(GmId gm, Meant meant, Delivery delivery, Supplier<Suggestion> read) {
		suggestions.reserve(gm);
		return suggestions.findSame(gm, meant, delivery).orElseGet(() -> {
			var load = suggestions.load(gm);
			load.checkRoomForAnother();
			var arrived = read.get();
			load.checkRoomFor(arrived.length());
			suggestions.add(arrived, meant, delivery);
			return arrived;
		});
	}

	private static String named(String from) {
		return Inputs.text("The name of the assistant", from, LONGEST_NAME);
	}

	private static Instant now() {
		return Instant.now().truncatedTo(ChronoUnit.MICROS);
	}

	private Suggestion fitted(Suggestion suggestion) {
		var contents = suggestion.contents();
		if (suggestion.campaign() == null) {
			worlds.checkRoomForAnother(suggestion.gm());
		} else {
			worlds.checkRoom(suggestion.gm(), suggestion.campaign(), contents.people().size(), contents.secrets().size());
		}
		if (suggestion.session() != null) {
			scripts.checkRoomForScene(suggestion.gm(), suggestion.session());
		}
		return suggestion.with(fitting.fit(suggestion.kind(), suggestion.game(), suggestion.contents()));
	}

	private void checkOffered(GameKey game) {
		if (rulesets.all().stream().noneMatch(system -> system.key().equals(game))) {
			throw new InvalidInputException("There is no game \"%s\". Use one of: %s".formatted(game == null ? "" : game.value(),
					rulesets.offered().stream().map(system -> system.key().value()).collect(Collectors.joining(", "))));
		}
		rulesets.offered(game);
	}
}
