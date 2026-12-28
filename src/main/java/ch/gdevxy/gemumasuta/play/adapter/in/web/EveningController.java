package ch.gdevxy.gemumasuta.play.adapter.in.web;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.application.BattleService;
import ch.gdevxy.gemumasuta.play.application.BattleView;
import ch.gdevxy.gemumasuta.play.application.EveningService;
import ch.gdevxy.gemumasuta.play.domain.Find;
import ch.gdevxy.gemumasuta.play.domain.Improvisation;
import ch.gdevxy.gemumasuta.play.domain.LastPlayed;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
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
@RequestMapping("/api")
@RequiredArgsConstructor
class EveningController {

	private final EveningService evenings;
	private final BattleService battles;

	@GetMapping("/evenings")
	List<LastPlayed> lastPlayed(GmId gm) {
		return evenings.lastPlayed(gm);
	}

	@GetMapping("/sessions/{session}/evening")
	EveningView view(GmId gm, @PathVariable UUID session) {
		return evenings.of(gm, new SessionId(session)).orElseThrow(() -> new NotFoundException("Evening"));
	}

	@PostMapping("/sessions/{session}/evening")
	EveningView start(GmId gm, @PathVariable UUID session) {
		return evenings.start(gm, new SessionId(session));
	}

	@DeleteMapping("/sessions/{session}/evening")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void discard(GmId gm, @PathVariable UUID session) {
		evenings.discard(gm, new SessionId(session));
	}

	@PostMapping("/evenings/{id}/scene")
	EveningView enter(GmId gm, @PathVariable UUID id, @RequestBody SceneChoice choice) {
		return evenings.enter(gm, id, choice.sceneId());
	}

	@PostMapping("/evenings/{id}/reading")
	EveningView read(GmId gm, @PathVariable UUID id, @RequestBody Reading reading) {
		return evenings.readUpTo(gm, id, reading.sceneId(), reading.upTo());
	}

	@PostMapping("/evenings/{id}/hour")
	EveningView moveClock(GmId gm, @PathVariable UUID id, @RequestBody Clock clock) {
		return evenings.moveClockTo(gm, id, clock.hour());
	}

	@PostMapping("/evenings/{id}/learned")
	EveningView learn(GmId gm, @PathVariable UUID id, @RequestBody Learning learning) {
		return learning.learned() ? evenings.learn(gm, id, learning.secretId()) : evenings.unlearn(gm, id, learning.secretId());
	}

	@PostMapping("/evenings/{id}/cues")
	EveningView improvise(GmId gm, @PathVariable UUID id, @RequestBody NewCue request) {
		return evenings.improvise(gm, id, request.sceneId(), request.words());
	}

	@PostMapping("/evenings/{id}/cues/{cue}/keep")
	EveningView keep(GmId gm, @PathVariable UUID id, @PathVariable UUID cue) {
		return evenings.keep(gm, id, cue);
	}

	@PostMapping("/evenings/{id}/cues/{cue}/finds/{find}/keep")
	EveningView keepFind(GmId gm, @PathVariable UUID id, @PathVariable UUID cue, @PathVariable UUID find) {
		return evenings.keepFind(gm, id, cue, find);
	}

	@DeleteMapping("/evenings/{id}/cues/{cue}")
	EveningView discardCue(GmId gm, @PathVariable UUID id, @PathVariable UUID cue) {
		return evenings.discardCue(gm, id, cue);
	}

	@PostMapping("/evenings/{id}/log")
	EveningView note(GmId gm, @PathVariable UUID id, @RequestBody Note note) {
		return evenings.note(gm, id, note.text());
	}

	@PostMapping("/evenings/{id}/battle")
	BattleView fight(GmId gm, @PathVariable UUID id, @RequestBody SceneChoice choice) {
		return battles.start(gm, id, choice.sceneId());
	}

	record SceneChoice(UUID sceneId) {
	}

	record Reading(UUID sceneId, int upTo) {
	}

	record Clock(int hour) {
	}

	record Learning(UUID secretId, boolean learned) {
	}

	record NewCue(UUID sceneId, CueRequest cue) {

		Improvisation words() {
			if (cue == null) {
				throw new InvalidInputException("There is nothing to say yet.");
			}
			return Improvisation.written(cue.prompt(), cue.read(), cue.lines(), cue.note(),
					Inputs.list("Things to be taken", cue.finds(), Improvisation.MOST_FINDS).stream().map(FindRequest::toFind).toList());
		}
	}

	/** @param finds null from a screen that knows of none */
	record CueRequest(String prompt, String read, List<EveningView.Spoken> lines, String note, List<FindRequest> finds) {
	}

	/** Whatever else the screen says about a find, such as its id, is decided here. */
	record FindRequest(String name, String amount, String about, PageRef page) {

		Find toFind() {
			return Find.written(name, amount, about, page == null || page.bookId() == null ? null : new Place(page.bookId(), page.page()));
		}
	}

	record Note(String text) {
	}
}
