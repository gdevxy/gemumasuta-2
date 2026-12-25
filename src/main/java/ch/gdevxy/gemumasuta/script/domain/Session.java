package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * An evening as written. It holds the order of its scenes, which are aggregates of their own.
 *
 * @param version counts rewrites of the head only, so that adding a scene does not disturb someone editing the recap
 */
public record Session(SessionId id, GmId owner, CampaignId campaign, int number, SessionHead head,
		List<UUID> sceneOrder, long version) {

	private static final int MOST_SCENES = 100;

	public Session {
		sceneOrder = List.copyOf(sceneOrder);
		if (sceneOrder.size() > MOST_SCENES) {
			throw new InvalidInputException("A session has at most %d scenes.".formatted(MOST_SCENES));
		}
	}

	public static Session begin(GmId owner, CampaignId campaign, int number, SessionHead head) {
		return new Session(SessionId.random(), owner, campaign, number, head, List.of(), 1);
	}

	public Session rewrite(SessionHead newHead, List<UUID> newOrder, long readVersion) {
		if (readVersion != version || !sameScenes(newOrder)) {
			throw new StaleVersionException("The session");
		}
		return new Session(id, owner, campaign, number, newHead, newOrder, version + 1);
	}

	public Session add(UUID scene) {
		return withOrder(Stream.concat(sceneOrder.stream(), Stream.of(scene)).toList());
	}

	public Session remove(UUID scene) {
		return withOrder(sceneOrder.stream().filter(other -> !other.equals(scene)).toList());
	}

	private boolean sameScenes(List<UUID> newOrder) {
		return newOrder != null && newOrder.size() == sceneOrder.size() && new HashSet<>(newOrder).equals(new HashSet<>(sceneOrder));
	}

	private Session withOrder(List<UUID> newOrder) {
		return new Session(id, owner, campaign, number, head, newOrder, version);
	}
}
