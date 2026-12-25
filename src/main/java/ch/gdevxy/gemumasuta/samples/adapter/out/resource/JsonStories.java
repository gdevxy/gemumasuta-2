package ch.gdevxy.gemumasuta.samples.adapter.out.resource;

import ch.gdevxy.gemumasuta.samples.domain.Stories;
import ch.gdevxy.gemumasuta.samples.domain.Story;
import ch.gdevxy.gemumasuta.samples.domain.StoryCheck;
import java.io.IOException;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.ResourcePatternResolver;
import org.springframework.stereotype.Component;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/** Reads every story when the application starts, and refuses to start with a broken one. */
@Component
class JsonStories implements Stories {

	private static final String FILES = "classpath:samples/*.json";

	private final List<Story> stories;

	JsonStories(ResourcePatternResolver resources, JsonMapper json) throws IOException {
		var strict = json.rebuild()
				.enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES)
				.build();
		this.stories = Stream.of(resources.getResources(FILES))
				.map(file -> read(file, strict))
				.sorted(Comparator.comparing(Story::key))
				.toList();
	}

	@Override
	public List<Story> all() {
		return stories;
	}

	private static Story read(Resource file, JsonMapper json) {
		try (var content = file.getInputStream()) {
			var story = json.readValue(content, Story.class);
			var flaws = StoryCheck.flawsOf(story);
			if (!flaws.isEmpty()) {
				throw new IllegalStateException(file.getFilename() + " is broken: " + String.join("; ", flaws));
			}
			return story;
		} catch (IOException e) {
			throw new IllegalStateException("Cannot read " + file.getFilename(), e);
		}
	}
}
