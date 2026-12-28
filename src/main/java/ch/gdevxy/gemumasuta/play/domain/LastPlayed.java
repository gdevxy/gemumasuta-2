package ch.gdevxy.gemumasuta.play.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.time.Instant;

/**
 * The evening of a story that was played last.
 *
 * @param at null when it was played before anybody took note
 */
public record LastPlayed(CampaignId campaignId, SessionId sessionId, Instant at) {
}
