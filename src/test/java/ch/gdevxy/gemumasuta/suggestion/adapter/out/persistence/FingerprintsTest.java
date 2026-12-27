package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Meant;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class FingerprintsTest {

	private static final String BEFORE_LANGUAGES = """
			{"meant":{"kind":"STORY","game":"shadowrun-6e","campaign":null,"session":null},"parcel":null}""";

	private final Fingerprints fingerprints = new Fingerprints(JsonMapper.builder().build());

	@Test
	void what_arrived_before_languages_is_recognised() throws Exception {
		var before = MessageDigest.getInstance("SHA-256").digest(BEFORE_LANGUAGES.getBytes(StandardCharsets.UTF_8));

		assertThat(fingerprints.of(meant(null), null)).isEqualTo(HexFormat.of().formatHex(before));
	}

	@Test
	void the_same_story_in_another_language_is_another_one() {
		assertThat(fingerprints.of(meant(Language.FRENCH), null)).isNotEqualTo(fingerprints.of(meant(null), null))
				.isNotEqualTo(fingerprints.of(meant(Language.GERMAN), null));
	}

	private static Meant meant(Language language) {
		return new Meant(Kind.STORY, GameKey.SHADOWRUN, language, null, null);
	}
}
