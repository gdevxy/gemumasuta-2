package ch.gdevxy.gemumasuta.suggestion.adapter.in.web;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox.Card;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox.Opened;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping.Kept;
import ch.gdevxy.gemumasuta.suggestion.domain.Comparison;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Field;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing.Place;
import ch.gdevxy.gemumasuta.suggestion.domain.Standing.State;
import ch.gdevxy.gemumasuta.suggestion.domain.Subject;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/suggestions")
@RequiredArgsConstructor
class SuggestionController {

	private final Inbox inbox;
	private final Keeping keeping;

	@GetMapping
	List<CardResponse> cards(GmId gm) {
		return inbox.cards(gm).stream().map(CardResponse::of).toList();
	}

	@GetMapping("/{id}")
	SuggestionResponse open(GmId gm, @PathVariable UUID id) {
		return SuggestionResponse.of(inbox.open(gm, new SuggestionId(id)));
	}

	@PostMapping("/{id}/keep")
	KeptResponse keep(GmId gm, @PathVariable UUID id, @RequestBody KeepRequest request) {
		return KeptResponse.of(keeping.keep(gm, new SuggestionId(id), request.contents(), request.readVersion()));
	}

	@PostMapping("/{id}/keep-changes")
	KeptResponse keepChanges(GmId gm, @PathVariable UUID id, @RequestBody KeepChangesRequest request) {
		return KeptResponse.of(keeping.keepChanges(gm, new SuggestionId(id), request.chosen(), request.seenStory()));
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void discard(GmId gm, @PathVariable UUID id) {
		inbox.discard(gm, new SuggestionId(id));
	}

	record CardResponse(UUID id, Kind kind, String from, Instant at, GameKey game, Language language, String title, CampaignId campaignId, String story,
			int people, int secrets, int scenes, int changes, List<String> about) {

		static CardResponse of(Card card) {
			var summary = card.summary();
			return new CardResponse(summary.id().value(), summary.kind(), summary.from(), summary.at(), summary.game(), card.language(), summary.title(),
					summary.campaign(), card.story(), summary.people(), summary.secrets(), summary.scenes(), summary.changes(), summary.about());
		}
	}

	record SuggestionResponse(UUID id, Kind kind, String from, Instant at, GameKey game, Language language, long version, CampaignId campaignId,
			SessionId sessionId, boolean incomplete, StoryHead story, List<NewPerson> people, List<SecretView> secrets,
			SessionHead session, List<NewScene> scenes, List<ChangedResponse> changed, int seen) {

		static SuggestionResponse of(Opened opened) {
			var suggestion = opened.suggestion();
			var contents = suggestion.contents();
			return new SuggestionResponse(suggestion.id().value(), suggestion.kind(), suggestion.from(), suggestion.at(), suggestion.game(),
					opened.language(), suggestion.version(), suggestion.campaign(), suggestion.session(), opened.incomplete(), contents.story(),
					contents.people(), contents.secrets(), contents.session(), contents.scenes(),
					opened.comparison() == null ? List.of() : ChangedResponse.each(opened.comparison()),
					opened.comparison() == null ? 0 : opened.comparison().seen());
		}
	}

	record KeepRequest(StoryHead story, List<NewPerson> people, List<SecretView> secrets, SessionHead session, List<NewScene> scenes,
			Long version) {

		Contents contents() {
			return new Contents(story, people, secrets, session, scenes);
		}

		long readVersion() {
			if (version == null) {
				throw new InvalidInputException("The version that was read is missing");
			}
			return version;
		}
	}

	/** One thing in the story, called what it is called now, with all that would change in it. */
	record ChangedResponse(Subject subject, UUID id, String name, SessionId sessionId, List<ChangeResponse> changes) {

		static List<ChangedResponse> each(Comparison comparison) {
			return comparison.standings().stream().collect(Collectors.groupingBy(standing -> standing.target().id(), LinkedHashMap::new, Collectors.toList()))
					.values().stream().map(ChangedResponse::of).toList();
		}

		private static ChangedResponse of(List<Standing> standings) {
			var target = standings.getFirst().target();
			return new ChangedResponse(target.subject(), target.id(), target.name(), target.session(), standings.stream().map(ChangeResponse::of).toList());
		}
	}

	record ChangeResponse(UUID id, Field field, Place row, State state, List<List<String>> now, List<List<String>> after, String reason) {

		static ChangeResponse of(Standing standing) {
			var change = standing.change();
			return new ChangeResponse(change.id(), change.field(), standing.place(), standing.state(), standing.now().all(), change.after().all(), change.reason());
		}
	}

	record KeepChangesRequest(List<UUID> changes, Integer seen) {

		List<UUID> chosen() {
			return Inputs.list("Changes", changes, Integer.MAX_VALUE);
		}

		int seenStory() {
			if (seen == null) {
				throw new InvalidInputException("What was seen of the story is missing");
			}
			return seen;
		}
	}

	record KeptResponse(CampaignId campaignId, SessionId sessionId, UUID personId, UUID sceneId) {

		static KeptResponse of(Kept kept) {
			return new KeptResponse(kept.campaign(), kept.session(), kept.person(), kept.scene());
		}
	}
}
