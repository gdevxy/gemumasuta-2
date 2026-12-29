package ch.gdevxy.gemumasuta.samples.application;

import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.samples.domain.Stories;
import ch.gdevxy.gemumasuta.samples.domain.Story;
import ch.gdevxy.gemumasuta.samples.domain.StoryCopy;
import ch.gdevxy.gemumasuta.script.Scripts;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class Samples {

	private final Stories stories;
	private final Worlds worlds;
	private final Scripts scripts;
	private final Rulesets rulesets;

	Samples(Stories stories, Worlds worlds, Scripts scripts, Rulesets rulesets) {
		this.stories = stories;
		this.worlds = worlds;
		this.scripts = scripts;
		this.rulesets = rulesets;
		known().forEach(this::checkSheets);
	}

	public List<Story> all() {
		return in(rulesets.offered());
	}

	@Transactional
	public Opened open(GmId gm, String key) {
		var copy = new StoryCopy(find(key));
		var campaign = worlds.create(gm, copy.world());
		var session = scripts.create(gm, copy.session(campaign));
		return new Opened(campaign, session.id());
	}

	private Story find(String key) {
		return known().stream().filter(story -> story.key().equals(key)).findFirst()
				.orElseThrow(() -> new NotFoundException("Sample"));
	}

	/** Nobody hears of a story whose game is hidden. */
	private List<Story> known() {
		return in(rulesets.all());
	}

	private List<Story> in(List<GameSystem> games) {
		var keys = games.stream().map(GameSystem::key).toList();
		return stories.all().stream().filter(story -> keys.contains(story.game())).toList();
	}

	private void checkSheets(Story story) {
		story.campaign().people().forEach(person -> rulesets.check(story.game(), person.sheet()));
	}

	public record Opened(CampaignId campaignId, SessionId sessionId) {
	}
}
