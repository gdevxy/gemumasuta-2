package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.UUID;

/** A page of a book that a story keeps at hand. */
public record Pin(UUID id, GmId owner, CampaignId campaign, UUID book, int page, String title) {

	private static final int LONGEST_TITLE = 160;

	public static Pin written(GmId owner, CampaignId campaign, UUID book, int page, String title) {
		return new Pin(UUID.randomUUID(), owner, campaign, book, page, Inputs.requiredText("The name of the page", title, LONGEST_TITLE));
	}
}
