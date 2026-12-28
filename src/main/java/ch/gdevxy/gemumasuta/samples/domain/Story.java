package ch.gdevxy.gemumasuta.samples.domain;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Ending;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Spot;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import java.util.List;
import java.util.Map;

/**
 * A ready-made story. People and secrets are known by short handles, which only mean something inside the story.
 *
 * @param line what the GM reads when choosing
 */
public record Story(String key, GameKey game, String line, Campaign campaign, Session session) {

	private static final Language WRITTEN_IN = Language.ENGLISH;

	public Language language() {
		return WRITTEN_IN;
	}

	public String title() {
		return session.title();
	}

	public record Campaign(String title, String premise, String tone, List<String> players, List<Person> people,
			List<Secret> secrets) {
	}

	public record Person(String id, String name, String role, boolean group, String wants, String fears, String look,
			String voice, String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet,
			List<Skill> skills, List<Attack> attacks, String gear) {
	}

	public record Secret(String id, String text) {
	}

	public record Session(String title, String recap, String opening, List<Hour> timeline, List<Scene> scenes) {
	}

	public record Scene(String name, String place, Mood mood, Atmosphere atmosphere, List<String> readAloud, List<Detail> lookCloser, List<Detail> notes,
			List<String> people, List<String> secrets, List<String> moments, Fight fight) {
	}

	public record Fight(String name, String begin, String plan, String twist, List<Ending> endings, BattleMap map,
			List<Foe> foes, List<Spot> playerSpots) {
	}

	public record Foe(String person, String name, int x, int y) {
	}
}
