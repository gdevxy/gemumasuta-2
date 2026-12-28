package ch.gdevxy.gemumasuta.script;

import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Track;
import java.util.List;
import java.util.UUID;

/** One evening as written. Mirrors {@code Session} in frontend/src/api/contract.ts. */
public record SessionView(SessionId id, CampaignId campaignId, int number, String title, String recap, String opening,
		List<Hour> timeline, List<SceneView> scenes, long version) {

	/**
	 * @param mood one of the {@link Mood} values, which picks a backdrop unless there is a picture
	 * @param atmosphere null for the usual one of its place
	 * @param pictureId null unless the game master brought one
	 * @param music of this scene and its fight
	 */
	public record SceneView(UUID id, String name, String place, Mood mood, Atmosphere atmosphere, UUID pictureId, List<String> readAloud,
			List<Detail> lookCloser, List<Detail> notes, List<UUID> people, List<UUID> secrets, List<String> moments, FightView fight,
			List<Track> music, long version) {

		/** A scene nobody chose music for. */
		public SceneView(UUID id, String name, String place, Mood mood, Atmosphere atmosphere, UUID pictureId, List<String> readAloud,
				List<Detail> lookCloser, List<Detail> notes, List<UUID> people, List<UUID> secrets, List<String> moments, FightView fight, long version) {
			this(id, name, place, mood, atmosphere, pictureId, readAloud, lookCloser, notes, people, secrets, moments, fight, List.of(), version);
		}
	}

	public record FightView(String name, String begin, String plan, String twist, List<Ending> endings, BattleMap map,
			List<Foe> foes, List<Spot> playerSpots) {
	}
}
