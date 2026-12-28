package ch.gdevxy.gemumasuta.script;

import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;

/** One evening as written. Mirrors {@code Session} in frontend/src/api/contract.ts. */
public record SessionView(SessionId id, CampaignId campaignId, int number, String title, String recap, String opening,
		List<Hour> timeline, List<SceneView> scenes, long version) {

	/**
	 * @param mood one of the {@link Mood} values, which picks a backdrop until a picture is painted
	 * @param atmosphere null for the usual one of its place
	 */
	public record SceneView(UUID id, String name, String place, Mood mood, Atmosphere atmosphere, UUID pictureId, List<String> readAloud,
			List<Detail> lookCloser, List<Detail> notes, List<UUID> people, List<UUID> secrets, List<String> moments, FightView fight,
			long version) {
	}

	public record FightView(String name, String begin, String plan, String twist, List<Ending> endings, BattleMap map,
			List<Foe> foes, List<Spot> playerSpots) {
	}
}
