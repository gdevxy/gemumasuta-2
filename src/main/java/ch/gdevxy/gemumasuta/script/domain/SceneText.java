package ch.gdevxy.gemumasuta.script.domain;

import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.world.Track;
import java.util.List;
import java.util.UUID;

/**
 * @param atmosphere null for the usual one of its place
 * @param notes for the game master alone, such as tests and tactics
 * @param fight null when nobody fights here
 * @param music null when nothing was said about it
 */
public record SceneText(String name, String place, Mood mood, Atmosphere atmosphere, List<String> readAloud, List<Detail> lookCloser, List<Detail> notes,
		List<UUID> people, List<UUID> secrets, List<String> moments, Fight fight, List<Track> music) {

	private static final int MOST_PARAGRAPHS = 100;
	private static final int MOST_DETAILS = 60;
	private static final int MOST_NOTES = 60;
	private static final int MOST_REFERENCES = 100;
	private static final int MOST_MOMENTS = 60;

	/** Checks what the game master wrote. What was stored before is not checked again. */
	public static SceneText written(String name, String place, Mood mood, Atmosphere atmosphere, List<String> readAloud, List<Detail> lookCloser, List<Detail> notes,
			List<UUID> people, List<UUID> secrets, List<String> moments, Fight fight) {
		return new SceneText(Written.line("The name of the scene", name), Written.line("The place", place),
				Written.chosen("The mood of the scene", mood),
				timed(atmosphere),
				Written.list("Paragraphs to read aloud", readAloud, MOST_PARAGRAPHS).stream()
						.map(paragraph -> Written.text("A paragraph to read aloud", paragraph))
						.toList(),
				Written.list("Things to notice", lookCloser, MOST_DETAILS).stream()
						.map(detail -> new Detail(Written.line("A thing to notice", detail.what()), Written.text("What they notice", detail.text())))
						.toList(),
				Written.list("Your notes", notes, MOST_NOTES).stream()
						.map(note -> new Detail(Written.line("The title of a note", note.what()), Written.text("A note", note.text())))
						.toList(),
				Written.list("People in the scene", people, MOST_REFERENCES).stream().distinct().toList(),
				Written.list("Secrets of the scene", secrets, MOST_REFERENCES).stream().distinct().toList(),
				Written.list("Moments", moments, MOST_MOMENTS).stream()
						.map(moment -> Written.text("A moment", moment))
						.toList(),
				fight, null);
	}

	/** Checks what the game master wrote, and accepts null for saying nothing. */
	public SceneText withMusic(List<Track> music) {
		return with(Track.written(music));
	}

	/** Whoever says nothing about the music does not change it. */
	SceneText unlessSaid(List<Track> musicBefore) {
		return music == null ? with(musicBefore) : this;
	}

	private SceneText with(List<Track> music) {
		return new SceneText(name, place, mood, atmosphere, readAloud, lookCloser, notes, people, secrets, moments, fight, music);
	}

	private static Atmosphere timed(Atmosphere atmosphere) {
		if (atmosphere != null) {
			Written.chosen("The time of day", atmosphere.time());
		}
		return atmosphere;
	}
}
