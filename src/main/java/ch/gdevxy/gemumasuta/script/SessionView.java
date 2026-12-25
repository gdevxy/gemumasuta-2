package ch.gdevxy.gemumasuta.script;

import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;

/** One evening as written. Mirrors {@code Session} in frontend/src/api/contract.ts. */
public record SessionView(SessionId id, CampaignId campaignId, int number, String title, String recap, String opening,
		List<Hour> timeline, List<SceneView> scenes, long version) {

	/** What happens at a given time if the players do nothing. */
	public record Hour(String at, String what) {
	}

	/** @param mood one of the {@link Mood} values, which picks a backdrop until a picture is painted */
	public record SceneView(UUID id, String name, String place, Mood mood, UUID pictureId, List<String> readAloud,
			List<Detail> lookCloser, List<UUID> people, List<UUID> secrets, List<String> moments, FightView fight,
			long version) {
	}

	public enum Mood { STREET, INTERIOR, INDUSTRIAL, CLINICAL, OPEN_ROAD, SKYLINE }

	public record Detail(String what, String text) {
	}

	public record FightView(String name, String begin, String plan, String twist, List<Ending> endings, BattleMap map,
			List<Foe> foes, List<Spot> playerSpots) {
	}

	public record Ending(String when, String text) {
	}

	/** Measured in squares. One square is one metre. */
	public record BattleMap(int width, int height, Ground ground, List<Piece> pieces) {
	}

	public enum Ground { CONCRETE, ASPHALT, TILE, WOOD, GRASS, METAL }

	public record Piece(PieceKind kind, int x, int y, int w, int h) {
	}

	/** WALL blocks movement and sight, COVER can be hidden behind, LIGHT is decoration. */
	public enum PieceKind { WALL, COVER, VEHICLE, DOOR, WATER, LIGHT }

	public record Foe(UUID personId, String name, int x, int y) {
	}

	public record Spot(int x, int y) {
	}
}
