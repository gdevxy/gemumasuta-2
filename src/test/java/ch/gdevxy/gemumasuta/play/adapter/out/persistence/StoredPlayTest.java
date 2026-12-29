package ch.gdevxy.gemumasuta.play.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.play.EveningView.Spoken;
import ch.gdevxy.gemumasuta.play.domain.Condition;
import ch.gdevxy.gemumasuta.play.domain.Find;
import ch.gdevxy.gemumasuta.play.domain.LogEntry;
import ch.gdevxy.gemumasuta.play.domain.Side;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Grades;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Initiative;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

/** These documents are in databases already. Never change them, add new ones. */
class StoredPlayTest {

	private static final UUID ONE = UUID.fromString("00000000-0000-0000-0000-000000000001");

	private final JsonMapper json = JsonMapper.builder().build();

	@Test
	void an_evening_of_the_first_version_is_read() {
		var evening = json.readValue("""
				{"currentScene": "00000000-0000-0000-0000-000000000001", "visited": ["00000000-0000-0000-0000-000000000001"], "hour": 1,
				 "readUpTo": {"00000000-0000-0000-0000-000000000001": 2}, "learned": ["00000000-0000-0000-0000-000000000001"],
				 "cues": [{"id": "00000000-0000-0000-0000-000000000001", "scene": "00000000-0000-0000-0000-000000000001", "prompt": "They wait",
				  "read": "Nothing.", "lines": [{"who": "Guard", "say": "Hey!", "how": "loud"}], "note": "", "kept": true}],
				 "log": [{"text": "They learned: x.", "about": "00000000-0000-0000-0000-000000000001"}, {"text": "A note", "about": null}],
				 "battle": null}""", StoredEvening.class).toState();

		assertThat(evening.currentScene()).isEqualTo(ONE);
		assertThat(evening.readUpTo()).containsEntry(ONE, 2);
		assertThat(evening.learned()).containsExactly(ONE);
		assertThat(evening.cues().getFirst().kept()).isTrue();
		assertThat(evening.cues().getFirst().words().lines()).containsExactly(new Spoken("Guard", "Hey!", "loud"));
		assertThat(evening.log()).containsExactly(new LogEntry("They learned: x.", ONE), new LogEntry("A note", null));
	}

	@Test
	void an_evening_with_things_to_be_taken_is_read() {
		var evening = json.readValue("""
				{"hour": 0, "cues": [{"id": "00000000-0000-0000-0000-000000000001", "scene": null, "prompt": "", "read": "Open.", "lines": [], "note": "",
				  "finds": [{"id": "00000000-0000-0000-0000-000000000001", "name": "Kettle", "amount": "1", "about": "Hot.",
				    "book": "00000000-0000-0000-0000-000000000001", "page": 7, "kept": true},
				   {"id": "00000000-0000-0000-0000-000000000001", "name": "Button", "amount": "", "about": "", "book": null, "page": null, "kept": false}],
				  "kept": false}]}""", StoredEvening.class).toState();

		assertThat(evening.cues().getFirst().words().finds()).containsExactly(new Find(ONE, "Kettle", "1", "Hot.", new Place(ONE, 7), true),
				new Find(ONE, "Button", "", "", null, false));
	}

	@Test
	void missing_collections_are_empty() {
		var evening = json.readValue("{\"hour\": 0, \"cues\": [{\"prompt\": \"\", \"read\": \"\", \"note\": \"\", \"kept\": false}]}", StoredEvening.class).toState();
		var battle = json.readValue("""
				{"game": "shadowrun-6e", "turnOrder": "CALLED", "map": {"width": 5, "height": 5, "ground": "TILE"}, "round": 1,
				 "combatants": [{"name": "Ana", "x": 0, "y": 0, "hidden": false, "profile": {}}]}""", StoredBattle.class).toState();

		assertThat(evening.visited()).isEmpty();
		assertThat(evening.readUpTo()).isEmpty();
		assertThat(evening.learned()).isEmpty();
		assertThat(evening.log()).isEmpty();
		assertThat(evening.cues().getFirst().words().lines()).isEmpty();
		assertThat(evening.cues().getFirst().words().finds()).isEmpty();
		assertThat(battle.map().pieces()).isEmpty();
		assertThat(battle.hadTheirTurn()).isEmpty();
		assertThat(battle.combatants().getFirst().damage()).isEmpty();
		assertThat(battle.combatants().getFirst().attacks()).isEmpty();
		assertThat(battle.combatants().getFirst().profile().tracks()).isEmpty();
	}

	@Test
	void a_battle_of_the_first_version_is_read_and_players_go_on_seeing_its_turn() {
		var battle = json.readValue("""
				{"scene": "00000000-0000-0000-0000-000000000001", "game": "shadowrun-6e", "turnOrder": "INITIATIVE",
				 "map": {"width": 10, "height": 8, "ground": "TILE", "pieces": [{"kind": "WALL", "x": 0, "y": 0, "w": 3, "h": 1}]},
				 "combatants": [{"id": "00000000-0000-0000-0000-000000000001", "name": "Guard", "personId": "00000000-0000-0000-0000-000000000001",
				  "portraitId": null, "x": 2, "y": 3, "hidden": true, "initiative": 12,
				  "profile": {"tracks": [{"key": "stun", "label": "Stun", "levels": ["", ""], "outAt": 2}], "initiative": {"base": 8, "dice": 1},
				   "numbers": [{"label": "Defense", "value": "4"}]},
				  "attacks": [{"name": "Pistol", "effect": "3P"}], "damage": {"stun": 1}, "outByHand": false}],
				 "hadTheirTurn": ["00000000-0000-0000-0000-000000000001"], "turnOf": "00000000-0000-0000-0000-000000000001", "round": 3}""", StoredBattle.class).toState();

		assertThat(battle.game()).isEqualTo(GameKeys.SHADOWRUN);
		assertThat(battle.map().pieces()).containsExactly(new Piece(PieceKind.WALL, 0, 0, 3, 1));
		assertThat(battle.hadTheirTurn()).containsExactly(ONE);
		assertThat(battle.lastSeenTurn()).isEqualTo(ONE);
		assertThat(battle.lastSeenRound()).isEqualTo(3);
		var guard = battle.combatants().getFirst();
		assertThat(guard.profile().initiative()).isEqualTo(new Initiative(8, 1, 6, false));
		assertThat(guard.profile().numbers()).containsExactly(new Derived("Defense", "4"));
		assertThat(guard.attacks()).containsExactly(new Attack("Pistol", "3P"));
		assertThat(guard.damage()).containsEntry("stun", 1);
		assertThat(guard.profile().tracks().getFirst().badlyHurtAt()).isEqualTo(2);
		assertThat(guard.space()).isEqualTo(1);
		assertThat(guard.marks()).isEmpty();
		assertThat(battle.firstSide()).isNull();
		assertThat(guard.outByHand()).isFalse();
		assertThat(guard.hidden()).isTrue();
		assertThat(guard.side()).isEqualTo(Side.FOES);
		assertThat(guard.playerId()).isNull();
		assertThat(battle.areas()).isEmpty();
	}

	@Test
	void damage_stored_before_there_were_two_kinds_of_it_counts_as_before() {
		var guard = json.readValue("""
				{"game": "shadowrun-6e", "turnOrder": "CALLED", "map": {"width": 5, "height": 5, "ground": "TILE"}, "round": 1,
				 "combatants": [{"name": "Guard", "personId": "00000000-0000-0000-0000-000000000001", "x": 0, "y": 0, "hidden": false,
				  "profile": {"tracks": [{"key": "stun", "label": "Stun", "levels": ["", "", ""], "outAt": 3, "badlyHurtAt": 2}]},
				  "damage": {"stun": 2}}]}""", StoredBattle.class).toState().combatants().getFirst();

		assertThat(guard.profile().tracks()).containsExactly(new DamageTrack("stun", "Stun", List.of("", "", ""), 3, 2));
		assertThat(guard.grave()).isEmpty();
		assertThat(guard.condition()).isEqualTo(Condition.BADLY_HURT);
	}

	@Test
	void two_kinds_of_damage_are_read() {
		var guard = json.readValue("""
				{"game": "shadowrun-6e", "turnOrder": "CALLED", "map": {"width": 5, "height": 5, "ground": "TILE"}, "round": 1,
				 "combatants": [{"name": "Guard", "personId": "00000000-0000-0000-0000-000000000001", "x": 0, "y": 0, "hidden": false,
				  "profile": {"tracks": [{"key": "nerve", "label": "Nerve", "levels": ["", ""], "outAt": 2, "badlyHurtAt": 2,
				   "grades": {"lighter": "Bruises", "graver": "Wounds", "lighterHalved": true}, "decides": false}]},
				  "damage": {"nerve": 2}, "grave": {"nerve": 1}}]}""", StoredBattle.class).toState().combatants().getFirst();

		assertThat(guard.profile().tracks())
				.containsExactly(new DamageTrack("nerve", "Nerve", List.of("", ""), 2, 2, new Grades("Bruises", "Wounds", true), false));
		assertThat(guard.damage()).containsEntry("nerve", 2);
		assertThat(guard.grave()).containsEntry("nerve", 1);
		assertThat(json.readValue(json.writeValueAsString(StoredCombatant.of(guard)), StoredCombatant.class).toCombatant()).isEqualTo(guard);
	}
}
