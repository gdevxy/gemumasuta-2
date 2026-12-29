package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Initiative;
import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.Words;
import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import ch.gdevxy.gemumasuta.ruleset.domain.Sheet;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Foe;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Piece;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.PlayerView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

/** A small story to play in tests: two guards at the dock, two secrets, two players. */
public final class Stage {

	public static final UUID GUARD = UUID.randomUUID();
	public static final UUID MAGE = UUID.randomUUID();
	public static final UUID EMPTY_VAN = UUID.randomUUID();
	public static final UUID TRAITOR = UUID.randomUUID();
	public static final UUID BOOTH = UUID.randomUUID();
	public static final UUID DOCK = UUID.randomUUID();
	public static final BattleMap MAP = new BattleMap(10, 8, Ground.CONCRETE, List.of(new Piece(PieceKind.WALL, 0, 0, 10, 1)));
	public static final CombatProfile PROFILE = new CombatProfile(
			List.of(new DamageTrack("physical", "Physical", Collections.nCopies(10, ""), 10, 6), new DamageTrack("stun", "Stun", Collections.nCopies(9, ""), 9, 6)),
			new Initiative(8, 2, 6, false), List.of(), 1, false);
	/** Skin has five boxes and decides who is out. Nerve has three and does not. */
	public static final CombatProfile TWO_KINDS = RealGames.withTwoKindsOfDamage().fight().combatProfile(new Sheet(Map.of()));

	private Stage() {
	}

	public static WorldView world(CampaignId campaign, String... players) {
		return world(campaign, Stream.of(players).map(name -> new PlayerView(UUID.randomUUID(), name, null)).toList());
	}

	public static WorldView world(CampaignId campaign, List<PlayerView> party) {
		return new WorldView(new CampaignView(campaign, GameKeys.SHADOWRUN, null, "Rain", "", "", party, 1),
				List.of(person(GUARD, "Guard"), person(MAGE, "Mage")),
				List.of(new SecretView(EMPTY_VAN, "The van is empty"), new SecretView(TRAITOR, "Mr. Johnson lies!")), List.of());
	}

	public static SessionView session(SessionId id, CampaignId campaign) {
		return session(id, campaign, ambush());
	}

	/** Makes every message to the table large. */
	public static SessionView sessionOnACrowdedMap(SessionId id, CampaignId campaign) {
		var map = new BattleMap(10, 8, Ground.CONCRETE, Collections.nCopies(400, new Piece(PieceKind.LIGHT, 1, 1, 1, 1)));
		return session(id, campaign, fight(map, List.of(), List.of()));
	}

	/** Nobody has seen the vault yet, the upper right quarter of the picture. */
	public static SessionView sessionOnAPicture(SessionId id, CampaignId campaign, UUID picture) {
		var vault = new Room("Vault", 5, 0, 5, 4, Ground.METAL, true, false);
		return session(id, campaign, fight(new BattleMap(10, 8, Ground.CONCRETE, List.of(), List.of(vault), picture), List.of(), List.of()));
	}

	private static SessionView session(SessionId id, CampaignId campaign, FightView fight) {
		return new SessionView(id, campaign, 1, "Friday", "", "", List.of(new Hour("22:00", "Rain"), new Hour("23:00", "The van leaves")),
				List.of(scene(BOOTH, "The booth", null), scene(DOCK, "The dock", fight)), 1);
	}

	public static Story story(String... players) {
		var campaign = CampaignId.random();
		return new Story(world(campaign, players), session(SessionId.random(), campaign));
	}

	static Story story(List<PlayerView> party) {
		var campaign = CampaignId.random();
		return new Story(world(campaign, party), session(SessionId.random(), campaign));
	}

	static Story storyOn(BattleMap map, String... players) {
		var campaign = CampaignId.random();
		return new Story(world(campaign, players), session(SessionId.random(), campaign, fight(map, ambush().foes(), ambush().playerSpots())));
	}

	public static GameSystem game(TurnOrder order) {
		return new GameSystem(GameKeys.SHADOWRUN, "Shadowrun", "", false, List.of(), order, new Words("", "", "", "", ""), null, "", "", "");
	}

	static FightView ambush() {
		return fight(MAP, List.of(new Foe(GUARD, "Left guard", 7, 3), new Foe(MAGE, "", 8, 4)), List.of(new Spot(1, 3), new Spot(1, 4)));
	}

	static FightView fight(BattleMap map, List<Foe> foes, List<Spot> spots) {
		return new FightView("Ambush at the dock", "", "", "", List.of(), map, foes, spots);
	}

	static SceneView scene(UUID id, String name, FightView fight) {
		return new SceneView(id, name, "", Mood.INDUSTRIAL, null, null, List.of("One.", "Two.", "Three."), List.of(), List.of(), List.of(), List.of(), List.of(), fight, 1);
	}

	private static PersonView person(UUID id, String name) {
		return new PersonView(id, name, "", false, "", "", "", "", "", List.of(), List.of(), "", Map.of(), List.of(), List.of(new Attack("Pistol", "3P")), "", null, null, 1);
	}
}
