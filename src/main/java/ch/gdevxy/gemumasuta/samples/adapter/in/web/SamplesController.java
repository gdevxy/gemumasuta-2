package ch.gdevxy.gemumasuta.samples.adapter.in.web;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.samples.application.Samples;
import ch.gdevxy.gemumasuta.samples.domain.Story;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/samples")
class SamplesController {

	private final Samples samples;

	SamplesController(Samples samples) {
		this.samples = samples;
	}

	@GetMapping
	List<Sample> all() {
		return samples.all().stream().map(Sample::of).toList();
	}

	@PostMapping("/{key}")
	Samples.Opened open(GmId gm, @PathVariable String key) {
		return samples.open(gm, key);
	}

	record Sample(String key, GameKey game, String title, String line, Language language) {

		static Sample of(Story story) {
			return new Sample(story.key(), story.game(), story.title(), story.line(), story.language());
		}
	}
}
