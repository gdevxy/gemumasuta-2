package ch.gdevxy.gemumasuta.world;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Everything true in a campaign. Mirrors {@code World} in frontend/src/api/contract.ts. */
public record WorldView(CampaignView campaign, List<PersonView> people, List<SecretView> secrets, List<FactView> facts) {

	/** @param language what the story is written in, null when nobody chose */
	public record CampaignView(CampaignId id, GameKey game, Language language, String title, String premise, String tone,
			List<String> players, long version) {
	}

	/** @param group true for a kind of person met several at a time, such as a guard */
	public record PersonView(UUID id, String name, String role, boolean group, String wants, String fears, String look,
			String voice, String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet,
			List<Skill> skills, List<Attack> attacks, String gear, UUID portraitId, long version) {
	}

	/** Exact words for a topic, and how to say them. */
	public record Line(String topic, String say, String how) {
	}

	/** @param level in the notation of the game, such as "13" or "9, 11 in crowds" */
	public record Skill(String name, String level) {
	}

	public record Attack(String name, String effect) {
	}

	public record SecretView(UUID id, String text) {
	}

	public record FactView(UUID id, String text, Origin origin) {
	}

	public enum Origin { WRITTEN, FOLLOWS, INVENTED }
}
