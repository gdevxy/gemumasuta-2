package ch.gdevxy.gemumasuta.play.adapter.in.web;

import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.play.application.BattleService;
import ch.gdevxy.gemumasuta.play.application.BattleView;
import ch.gdevxy.gemumasuta.play.domain.Area;
import ch.gdevxy.gemumasuta.play.domain.Harm;
import ch.gdevxy.gemumasuta.play.domain.Side;
import ch.gdevxy.gemumasuta.script.PieceState;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Inputs;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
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

	@PostMapping("/hurt")
	BattleView hurt(GmId gm, @PathVariable UUID id, @RequestBody Hurt hurt) {
		var blows = Inputs.list("One blow", hurt.blows(), 100).stream().collect(Collectors.toMap(Blow::combatantId, Blow::amount, Integer::sum));
		return battles.hurt(gm, id, hurt.track(), blows, Harm.of(Boolean.TRUE.equals(hurt.grave()), Boolean.TRUE.equals(hurt.spent())), Boolean.TRUE.equals(hurt.area()));
	}

	@PostMapping("/condition")
	BattleView mark(GmId gm, @PathVariable UUID id, @RequestBody Mark mark) {
		return battles.mark(gm, id, mark.combatantId(), mark.condition(), mark.on());
	}

	@PostMapping("/pool")
	BattleView setPool(GmId gm, @PathVariable UUID id, @RequestBody Pool pool) {
		return battles.setPool(gm, id, pool.left());
	}

	@PostMapping("/join")
	BattleView join(GmId gm, @PathVariable UUID id, @RequestBody Join join) {
		return battles.join(gm, id, join.personId(), join.name(), join.side() == null ? Side.FOES : join.side());
	}

	@PostMapping("/side")
	BattleView takeSide(GmId gm, @PathVariable UUID id, @RequestBody SideChange change) {
		return battles.takeSide(gm, id, change.combatantId(), change.side());
	}

	@PostMapping("/area")
	BattleView lay(GmId gm, @PathVariable UUID id, @RequestBody Area area) {
		return battles.lay(gm, id, area);
	}

	@PostMapping("/lift")
	BattleView lift(GmId gm, @PathVariable UUID id, @RequestBody Lift lift) {
		return battles.lift(gm, id, lift.areaId());
	}

	@PostMapping("/undo")
	BattleView undo(GmId gm, @PathVariable UUID id, @RequestBody Undo undo) {
		return battles.undo(gm, id, undo.what());
	}

	@PostMapping("/leave")
	BattleView leave(GmId gm, @PathVariable UUID id, @RequestBody Leave leave) {
		return battles.leave(gm, id, leave.combatantId());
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

	record Undo(String what) {
	}

	/** @param grave and {@code spent} only for tracks with two kinds of damage. Without them it is the lighter one */
	record Hurt(String track, List<Blow> blows, Boolean area, Boolean grave, Boolean spent) {
	}

	record Blow(UUID combatantId, int amount) {
	}

	record Mark(UUID combatantId, String condition, boolean on) {
	}

	record Pool(int left) {
	}

	record Join(UUID personId, String name, Side side) {
	}

	record SideChange(UUID combatantId, Side side) {
	}

	record Lift(UUID areaId) {
	}

	record Leave(UUID combatantId) {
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
