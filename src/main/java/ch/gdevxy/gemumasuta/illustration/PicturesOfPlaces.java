package ch.gdevxy.gemumasuta.illustration;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;

/** Pictures of places that game masters bring themselves. */
public interface PicturesOfPlaces {

	/** Whether this is a picture of a place that the game master brought into this campaign. */
	boolean has(GmId gm, CampaignId campaign, UUID picture);

	/** @return what a painter needs to know to paint the place in the look of the campaign's game */
	String describe(GmId gm, CampaignId campaign, Place place);

	/**
	 * What players see and hear there. Everything but the kind may be missing.
	 *
	 * @param where in the words of the game master
	 * @param kind such as "forest" or "open road"
	 */
	record Place(String name, String where, String kind, String time, String season, String weather, List<String> readAloud) {
	}
}
