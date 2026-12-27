package ch.gdevxy.gemumasuta.suggestion.adapter.in.web;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox.Card;
import ch.gdevxy.gemumasuta.suggestion.application.Inbox.Opened;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping;
import ch.gdevxy.gemumasuta.suggestion.application.Keeping.Kept;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.SessionHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Contents.StoryHead;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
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

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void discard(GmId gm, @PathVariable UUID id) {
		inbox.discard(gm, new SuggestionId(id));
	}

	record CardResponse(UUID id, Kind kind, String from, Instant at, GameKey game, Language language, String title, CampaignId campaignId, String story,
			int people, int secrets, int scenes) {

		static CardResponse of(Card card) {
			var summary = card.summary();
			return new CardResponse(summary.id().value(), summary.kind(), summary.from(), summary.at(), summary.game(), card.language(), summary.title(),
					summary.campaign(), card.story(), summary.people(), summary.secrets(), summary.scenes());
		}
	}

	record SuggestionResponse(UUID id, Kind kind, String from, Instant at, GameKey game, Language language, long version, CampaignId campaignId,
			SessionId sessionId, boolean incomplete, StoryHead story, List<NewPerson> people, List<SecretView> secrets,
			SessionHead session, List<NewScene> scenes) {

		static SuggestionResponse of(Opened opened) {
			var suggestion = opened.suggestion();
			var contents = suggestion.contents();
			return new SuggestionResponse(suggestion.id().value(), suggestion.kind(), suggestion.from(), suggestion.at(), suggestion.game(),
					opened.language(), suggestion.version(), suggestion.campaign(), suggestion.session(), opened.incomplete(), contents.story(),
					contents.people(), contents.secrets(), contents.session(), contents.scenes());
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

	record KeptResponse(CampaignId campaignId, SessionId sessionId, UUID personId, UUID sceneId) {

		static KeptResponse of(Kept kept) {
			return new KeptResponse(kept.campaign(), kept.session(), kept.person(), kept.scene());
		}
	}
}
