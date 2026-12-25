package ch.gdevxy.gemumasuta.samples.application;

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

	Samples(Stories stories, Worlds worlds, Scripts scripts, Rulesets rulesets) {
		this.stories = stories;
		this.worlds = worlds;
		this.scripts = scripts;
		stories.all().forEach(story -> checkSheets(story, rulesets));
	}

	public List<Story> all() {
		return stories.all();
	}

	@Transactional
	public Opened open(GmId gm, String key) {
		var copy = new StoryCopy(find(key));
		var campaign = worlds.create(gm, copy.world());
		var session = scripts.create(gm, copy.session(campaign));
		return new Opened(campaign, session.id());
	}

	private Story find(String key) {
		return stories.all().stream().filter(story -> story.key().equals(key)).findFirst()
				.orElseThrow(() -> new NotFoundException("Sample"));
	}

	private static void checkSheets(Story story, Rulesets rulesets) {
		story.campaign().people().forEach(person -> rulesets.check(story.game(), person.sheet()));
	}

	public record Opened(CampaignId campaignId, SessionId sessionId) {
	}
}
