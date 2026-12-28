package ch.gdevxy.gemumasuta.world;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.Track.During;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class TrackTest {

	private static final UUID ID = UUID.randomUUID();

	@Test
	void only_a_title_is_needed() {
		var piece = Track.written(List.of(new Track(null, " Rain ", null, null, null, null))).getFirst();

		assertThat(piece.id()).isNotNull();
		assertThat(piece).isEqualTo(new Track(piece.id(), "Rain", "", "", null, During.SCENE));
		refused(new Track(ID, " ", "Vangelis", "", null, During.SCENE), "The title of a piece of music is still empty");
	}

	@Test
	void saying_nothing_is_not_the_same_as_choosing_nothing() {
		assertThat(Track.written(null)).isNull();
		assertThat(Track.written(List.of())).isEmpty();
	}

	@Test
	void a_story_or_a_scene_has_room_for_twenty_pieces() {
		assertThat(Track.written(Collections.nCopies(20, linked(null)))).hasSize(20);
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> Track.written(Collections.nCopies(21, linked(null))))
				.withMessage("Pieces of music: 20 is the most");
	}

	@Test
	void texts_have_limits() {
		refused(new Track(ID, "x".repeat(201), "", "", null, null), "The title of a piece of music is too long");
		refused(new Track(ID, "x", "x".repeat(201), "", null, null), "Who a piece of music is by is too long");
		refused(new Track(ID, "x", "", "x".repeat(501), null, null), "Why a piece of music fits is too long");
		refused(linked("https://example.org/" + "x".repeat(1000)), "The address of a piece of music is too long");
	}

	@ParameterizedTest
	@ValueSource(strings = {"https://www.youtube.com/watch?v=dQw4w9WgXcQ", "HTTPS://open.spotify.com/track/1", "https://example.org:8443/a%20b?x=1#t=3",
			"https://my_band.bandcamp.com/track/rain", "https://example.org/listen?ids=1|2", "https://example.org/100%", "https://example.org?x=1"})
	void a_link_leads_to_a_page(String link) {
		assertThat(Track.written(List.of(linked(link)))).extracting(Track::link).containsExactly(link);
	}

	@Test
	void an_empty_link_is_none() {
		assertThat(Track.written(List.of(linked(" ")))).extracting(Track::link).containsExactly((String) null);
	}

	@ParameterizedTest
	@ValueSource(strings = {"http://www.youtube.com/watch?v=dQw4w9WgXcQ", "javascript:alert(1)", "data:text/html,x", "www.youtube.com", "https://", "https:///path",
			"https:youtube.com", "https://ann:secret@example.org/", "https://ann@example.org/", "https://example.org/ x", "//example.org"})
	void any_other_link_is_refused(String link) {
		refused(linked(link), "The address of a piece of music has to start with https://");
	}

	private static Track linked(String link) {
		return new Track(ID, "Rain", "", "", link, During.SCENE);
	}

	private static void refused(Track piece, String why) {
		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> Track.written(List.of(piece))).withMessageStartingWith(why);
	}
}
