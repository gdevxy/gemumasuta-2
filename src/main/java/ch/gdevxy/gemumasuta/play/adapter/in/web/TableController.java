package ch.gdevxy.gemumasuta.play.adapter.in.web;

import ch.gdevxy.gemumasuta.play.application.BattleService;
import ch.gdevxy.gemumasuta.play.domain.TableView;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** Open to anyone who has the code of the table. */
@RestController
@RequestMapping("/api/table/{code}")
@RequiredArgsConstructor
class TableController {

	private final BattleService battles;
	private final TableScreens screens;

	@GetMapping
	TableView view(@PathVariable String code) {
		return battles.table(code).view();
	}

	@GetMapping(path = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
	ResponseEntity<SseEmitter> stream(@PathVariable String code) {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noStore())
				.header("X-Accel-Buffering", "no")
				.body(screens.open(code, () -> battles.table(code)));
	}
}
