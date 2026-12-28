package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.Objects;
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
	private static final int MOST_IN_STORY = 100;
	private static final int MOST_IN_ALL_STORIES = 500;

	public Session {
		sceneOrder = List.copyOf(sceneOrder);
	}

	public static void checkRoomForAnother(int inStory, int inAllStories) {
		if (inStory >= MOST_IN_STORY) {
			throw new InvalidInputException("This story already has %d sessions, which is the most. Remove one you no longer need first.".formatted(MOST_IN_STORY));
		}
		if (inAllStories >= MOST_IN_ALL_STORIES) {
			throw new InvalidInputException("Your stories already have %d sessions together, which is the most. Remove one you no longer need first."
					.formatted(MOST_IN_ALL_STORIES));
		}
	}

	public static Session begin(GmId owner, CampaignId campaign, int number, SessionHead head) {
		return new Session(SessionId.random(), owner, campaign, number, head, List.of(), 1);
	}

	/** @param wishedOrder may name scenes that are gone and forget new ones, which then go last */
	public Session rewrite(SessionHead newHead, List<UUID> wishedOrder, long readVersion) {
		if (readVersion != version) {
			throw new StaleVersionException("The session");
		}
		var wished = wishedOrder == null ? Stream.<UUID>empty() : wishedOrder.stream().filter(Objects::nonNull).filter(sceneOrder::contains);
		var newOrder = Stream.concat(wished, sceneOrder.stream()).distinct().toList();
		return new Session(id, owner, campaign, number, newHead, newOrder, version + 1);
	}

	public void checkRoomForScene() {
		if (sceneOrder.size() >= MOST_SCENES) {
			throw new InvalidInputException("A session has at most %d scenes.".formatted(MOST_SCENES));
		}
	}

	public Session add(UUID scene) {
		checkRoomForScene();
		return withOrder(Stream.concat(sceneOrder.stream(), Stream.of(scene)).toList());
	}

	public Session remove(UUID scene) {
		return withOrder(sceneOrder.stream().filter(other -> !other.equals(scene)).toList());
	}

	private Session withOrder(List<UUID> newOrder) {
		return new Session(id, owner, campaign, number, head, newOrder, version);
	}
}
