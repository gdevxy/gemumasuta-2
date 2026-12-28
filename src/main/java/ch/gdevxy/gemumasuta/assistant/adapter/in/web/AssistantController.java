package ch.gdevxy.gemumasuta.assistant.adapter.in.web;

import ch.gdevxy.gemumasuta.assistant.application.Afterwards;
import ch.gdevxy.gemumasuta.assistant.application.AtTheTable;
import ch.gdevxy.gemumasuta.assistant.application.Availability;
import ch.gdevxy.gemumasuta.assistant.application.FromBooks;
import ch.gdevxy.gemumasuta.assistant.application.Preparation;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Answer;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.BookAnswer;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.CueDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Gap;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Move;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Outline;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.PersonDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.Question;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.SessionDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.TrackDraft;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/assistant")
@RequiredArgsConstructor
class AssistantController {

	private final Availability availability;
	private final Preparation preparation;
	private final AtTheTable atTheTable;
	private final Afterwards afterwards;
	private final FromBooks fromBooks;

	record Status(boolean available, int leftToday) {
	}

	record IdeaRequest(@NotNull GameKey game, String idea, Language language) {
	}

	record Questions(List<Question> questions) {
	}

	record OutlineRequest(@NotNull GameKey game, String idea, List<@NotNull Answer> answers, Language language) {
	}

	record PersonRequest(@NotNull UUID campaignId, String brief) {
	}

	record SceneRequest(@NotNull UUID sessionId, String brief) {
	}

	record CueRequest(@NotNull UUID sessionId, @NotNull UUID sceneId, String prompt) {
	}

	record ReplyRequest(@NotNull UUID sessionId, @NotNull UUID sceneId, @NotNull UUID personId, String said) {
	}

	/** @param sceneId null for music of the whole story */
	record MusicRequest(@NotNull UUID sessionId, UUID sceneId, String wish) {
	}

	record Music(List<TrackDraft> tracks) {
	}

	record GapsRequest(@NotNull UUID sessionId) {
	}

	record Gaps(List<Gap> gaps) {
	}

	record AftermathRequest(@NotNull UUID sessionId, String told) {
	}

	record Moves(List<Move> moves) {
	}

	record NextSessionRequest(@NotNull UUID sessionId, List<String> moves) {
	}

	/** @param campaignId null outside of a story */
	record LookUpRequest(@NotNull GameKey game, String question, UUID campaignId) {
	}

	record FromBookRequest(@NotNull UUID campaignId, @NotNull UUID bookId, int page, String name) {
	}

	@GetMapping
	Status status(GmId gm) {
		return new Status(availability.available(gm), availability.leftToday(gm));
	}

	@PostMapping("/questions")
	Questions questions(GmId gm, @Valid @RequestBody IdeaRequest request) {
		return new Questions(preparation.questions(gm, request.game(), request.language(), request.idea()));
	}

	@PostMapping("/outline")
	Outline outline(GmId gm, @Valid @RequestBody OutlineRequest request) {
		return preparation.outline(gm, request.game(), request.language(), request.idea(), orEmpty(request.answers()));
	}

	@PostMapping("/person")
	PersonDraft person(GmId gm, @Valid @RequestBody PersonRequest request) {
		return preparation.person(gm, new CampaignId(request.campaignId()), request.brief());
	}

	@PostMapping("/scene")
	NewScene scene(GmId gm, @Valid @RequestBody SceneRequest request) {
		return preparation.scene(gm, new SessionId(request.sessionId()), request.brief());
	}

	@PostMapping("/cue")
	CueDraft cue(GmId gm, @Valid @RequestBody CueRequest request) {
		return atTheTable.cue(gm, new SessionId(request.sessionId()), request.sceneId(), request.prompt());
	}

	@PostMapping("/reply")
	Line reply(GmId gm, @Valid @RequestBody ReplyRequest request) {
		return atTheTable.reply(gm, new SessionId(request.sessionId()), request.sceneId(), request.personId(), request.said());
	}

	@PostMapping("/music")
	Music music(GmId gm, @Valid @RequestBody MusicRequest request) {
		return new Music(atTheTable.music(gm, new SessionId(request.sessionId()), request.sceneId(), request.wish()));
	}

	@PostMapping("/gaps")
	Gaps gaps(GmId gm, @Valid @RequestBody GapsRequest request) {
		return new Gaps(preparation.gaps(gm, new SessionId(request.sessionId())));
	}

	@PostMapping("/aftermath")
	Moves aftermath(GmId gm, @Valid @RequestBody AftermathRequest request) {
		return new Moves(afterwards.aftermath(gm, new SessionId(request.sessionId()), request.told()));
	}

	@PostMapping("/next-session")
	SessionDraft nextSession(GmId gm, @Valid @RequestBody NextSessionRequest request) {
		return afterwards.nextSession(gm, new SessionId(request.sessionId()), orEmpty(request.moves()));
	}

	@PostMapping("/look-up")
	BookAnswer lookUp(GmId gm, @Valid @RequestBody LookUpRequest request) {
		return fromBooks.lookUp(gm, request.game(), request.campaignId() == null ? null : new CampaignId(request.campaignId()), request.question());
	}

	@PostMapping("/from-book")
	PersonDraft fromBook(GmId gm, @Valid @RequestBody FromBookRequest request) {
		return fromBooks.person(gm, new CampaignId(request.campaignId()), request.bookId(), request.page(), request.name());
	}

	private static <T> List<T> orEmpty(List<T> list) {
		return list == null ? List.of() : list;
	}
}
