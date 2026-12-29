package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.DayTime;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Season;
import ch.gdevxy.gemumasuta.script.Weather;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Meant;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import ch.gdevxy.gemumasuta.suggestion.domain.SceneParcel;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class FingerprintsTest {

	private static final String BEFORE_LANGUAGES = """
			{"meant":{"kind":"STORY","game":"shadowrun-6e","campaign":null,"session":null},"parcel":null}""";

	private static final String BEFORE_ATMOSPHERES = """
			{"story":null,"people":null,"secrets":null,"session":null,"scenes":[{"scene":{"name":"The yard","place":"","mood":"STREET",\
			"readAloud":[],"lookCloser":[],"notes":[],"people":[],"secrets":[],"moments":[],"fight":null},"people":null,"secrets":null,"foes":null}]}""";

	private final Fingerprints fingerprints = new Fingerprints(JsonMapper.builder().build());

	@Test
	void what_arrived_before_languages_is_recognised() throws Exception {
		var before = MessageDigest.getInstance("SHA-256").digest(BEFORE_LANGUAGES.getBytes(StandardCharsets.UTF_8));

		assertThat(fingerprints.of(meant(null), null)).isEqualTo(HexFormat.of().formatHex(before));
	}

	@Test
	void what_arrived_before_atmospheres_is_recognised() throws Exception {
		var before = MessageDigest.getInstance("SHA-256").digest(BEFORE_ATMOSPHERES.getBytes(StandardCharsets.UTF_8));

		assertThat(fingerprints.of(yardIn(null))).isEqualTo(HexFormat.of().formatHex(before))
				.isNotEqualTo(fingerprints.of(yardIn(new Atmosphere(DayTime.NIGHT, Season.WINTER, Weather.SNOW))));
	}

	@Test
	void the_same_story_in_another_language_is_another_one() {
		assertThat(fingerprints.of(meant(Language.FRENCH), null)).isNotEqualTo(fingerprints.of(meant(null), null))
				.isNotEqualTo(fingerprints.of(meant(Language.GERMAN), null));
	}

	private static Parcel yardIn(Atmosphere atmosphere) {
		var yard = new NewScene("The yard", "", Mood.STREET, atmosphere, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), null);
		return new Parcel(null, null, null, null, List.of(new SceneParcel(yard, null, null, null)));
	}

	private static Meant meant(Language language) {
		return new Meant(Kind.STORY, GameKeys.SHADOWRUN, language, null, null);
	}
}
