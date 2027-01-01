package ch.gdevxy.gemumasuta.world;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** How other contexts read, extend and revise a world. Unknown or foreign campaigns are NotFoundException. */
public interface Worlds {

	/** Newest first. */
	List<StoryCard> stories(GmId gm);

	WorldView view(GmId gm, CampaignId campaign);

	/** Creates a campaign with its people and secrets, which keep the ids given here. */
	CampaignId create(GmId gm, NewWorld world);

	/** The person keeps the id given here. */
	PersonView add(GmId gm, CampaignId campaign, NewPerson person);

	/** The secret keeps the id given here. */
	SecretView add(GmId gm, CampaignId campaign, SecretView secret);

	/** Everything else about the campaign stays. An old version is a StaleVersionException. */
	CampaignView revise(GmId gm, CampaignId campaign, String title, String premise, String tone, long readVersion);

	/** The person with this id becomes the one given here, and keeps their portrait and where they come from. An old version is a StaleVersionException. */
	PersonView revise(GmId gm, CampaignId campaign, NewPerson person, long readVersion);

	/** The secret with this id gets the text given here. */
	SecretView revise(GmId gm, CampaignId campaign, SecretView secret);

	/**
	 * Refuses what {@link #create} would refuse. Stores nothing.
	 *
	 * @return the world as it would be kept
	 */
	NewWorld check(NewWorld world);

	/**
	 * Refuses who could not be added to a story of this game. Stores nothing.
	 *
	 * @return the person as they would be kept
	 */
	NewPerson check(GameKey game, NewPerson person);

	/** @return the secret as it would be kept */
	SecretView check(SecretView secret);

	/** Refuses when the game master has as many campaigns as they can have. Stores nothing. */
	void checkRoomForAnother(GmId gm);

	/** Refuses more people and secrets than the campaign has room for. Stores nothing. */
	void checkRoom(GmId gm, CampaignId campaign, int morePeople, int moreSecrets);

	void remember(GmId gm, CampaignId campaign, String fact, WorldView.Origin origin);

	/**
	 * @param picture null takes the portrait away
	 * @return the portrait this one replaced, which nobody else is told about
	 */
	Optional<UUID> givePortrait(GmId gm, CampaignId campaign, UUID person, UUID picture);

	/**
	 * Leaves the version of the campaign as it is, so that nobody who edits it is disturbed.
	 *
	 * @param picture null takes the portrait away
	 * @return the portrait this one replaced, which nobody else is told about
	 */
	Optional<UUID> givePlayerPortrait(GmId gm, CampaignId campaign, UUID player, UUID picture);

	/** For cleaning up, so it looks into the stories of everybody. @return those of the pictures that somebody has as their portrait */
	Set<UUID> portraitsInUse(Collection<UUID> pictures);

	record StoryCard(CampaignId id, GameKey game, Language language, String title, String premise) {
	}

	/** @param language null when nobody chose one */
	record NewWorld(GameKey game, Language language, String title, String premise, String tone, List<String> players,
			List<NewPerson> people, List<SecretView> secrets) {
	}

	record NewPerson(UUID id, String name, String role, boolean group, String wants, String fears, String look,
			String voice, String hello, List<WorldView.Line> ask, List<WorldView.Line> push, String never,
			Map<String, String> sheet, List<WorldView.Skill> skills, List<WorldView.Attack> attacks, String gear) {

		public static NewPerson of(PersonView person) {
			return new NewPerson(person.id(), person.name(), person.role(), person.group(), person.wants(), person.fears(), person.look(),
					person.voice(), person.hello(), person.ask(), person.push(), person.never(), person.sheet(), person.skills(),
					person.attacks(), person.gear());
		}
	}
}
