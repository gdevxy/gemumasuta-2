package ch.gdevxy.gemumasuta.play.adapter.in.web;

import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.application.BattleService;
import ch.gdevxy.gemumasuta.play.application.BattleView;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/battles/{id}")
@RequiredArgsConstructor
class BattleController {

	private final BattleService battles;

	@GetMapping
	BattleView view(GmId gm, @PathVariable UUID id) {
		return battles.view(gm, id);
	}

	@PostMapping("/move")
	BattleView move(GmId gm, @PathVariable UUID id, @RequestBody Move move) {
		return battles.move(gm, id, move.combatantId(), move.x(), move.y());
	}

	@PostMapping("/initiative")
	BattleView setInitiative(GmId gm, @PathVariable UUID id, @RequestBody Initiative initiative) {
		return battles.setInitiative(gm, id, initiative.combatantId(), initiative.score());
	}

	@PostMapping("/damage")
	BattleView damage(GmId gm, @PathVariable UUID id, @RequestBody Damage damage) {
		return battles.damage(gm, id, damage.combatantId(), damage.track(), damage.level());
	}

	@PostMapping("/out")
	BattleView setOut(GmId gm, @PathVariable UUID id, @RequestBody Out out) {
		return battles.setOut(gm, id, out.combatantId(), out.out());
	}

	@PostMapping("/hide")
	BattleView hide(GmId gm, @PathVariable UUID id, @RequestBody Hide hide) {
		return battles.hide(gm, id, hide.combatantId(), hide.hidden());
	}

	@PostMapping("/thing")
	BattleView changeThing(GmId gm, @PathVariable UUID id, @RequestBody ThingChange thing) {
		return battles.changeThing(gm, id, thing.index(), thing.state());
	}

	@PostMapping("/room")
	BattleView setUnexplored(GmId gm, @PathVariable UUID id, @RequestBody RoomChange room) {
		return battles.setUnexplored(gm, id, room.index(), room.unexplored());
	}

	@PostMapping("/turn")
	BattleView turn(GmId gm, @PathVariable UUID id, @RequestBody(required = false) Turn turn) {
		return turn == null || turn.combatantId() == null ? battles.nextTurn(gm, id) : battles.giveTurnTo(gm, id, turn.combatantId());
	}

	@PostMapping("/end")
	EveningView end(GmId gm, @PathVariable UUID id, @RequestBody End end) {
		return battles.end(gm, id, end.ending());
	}

	record Move(UUID combatantId, int x, int y) {
	}

	record Initiative(UUID combatantId, Integer score) {
	}

	record Damage(UUID combatantId, String track, int level) {
	}

	record Out(UUID combatantId, boolean out) {
	}

	record Hide(UUID combatantId, boolean hidden) {
	}

	record ThingChange(int index, PieceState state) {
	}

	record RoomChange(int index, boolean unexplored) {
	}

	record Turn(UUID combatantId) {
	}

	record End(String ending) {
	}
}
