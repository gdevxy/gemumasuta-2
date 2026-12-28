package ch.gdevxy.gemumasuta.assistant.domain.prompt;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.Music;
import ch.gdevxy.gemumasuta.play.EveningView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.world.Track;
import java.util.List;
import java.util.stream.Collectors;

/** Music that exists, to play while a place or the whole story is told. */
public final class MusicPrompt {

	private static final String TASK = """
			Recommend music and sounds to play in the background while %s. What the game master wishes for is in <request>, and may be empty.
			The game master looks for each piece by its name at YouTube or Spotify, so it has to be there.
			- pieces: 4 to 6. Only recordings you are certain exist under exactly this title by exactly this artist: well-known soundtracks of films, series
			  and games, well-known albums and pieces, and well-known makers of ambience for the table. When in doubt, leave it out and name something better known.
			- title: the name of the piece as it was published, never translated. by: the composer or artist, with the film, series or game it is from when it is from one.
			  Never an address, never a length, never anything in either that is not part of the name.
			- why: up to 15 words for the game master alone: what it does for this place and this moment. Not that it is good, and not what kind of music it is.
			- during: SCENE for music to talk over, FIGHT for music that drives a fight. %s
			People read aloud and talk over it, so prefer music without singing, without sudden changes, and long enough to forget about.
			Vary what you choose: not twice from the same album or series, not only the most obvious one, and one that is only the sound of the place.
			What is already chosen is in <chosen>. Never name any of it again.
			What the players do not know yet may colour the mood, and never makes the choice a hint that the players would hear.
			""";

	private static final String FOR_THE_STORY = "any scene of this story is played";
	private static final String HERE = "the players are in the scene marked as the one where they are now";
	private static final String FIGHTING = "Right now they are fighting, so most of them are for the fight.";
	private static final String IF_ANY = "Name one or two for the fight when there may be one, or when the wish asks for it.";

	private MusicPrompt() {
	}

	/** @param scene null for music of the whole story */
	public static Assignment<Music> of(Story story, SceneView scene, List<Track> chosen, String wish) {
		String request = Quoted.block("chosen", chosen.stream().map(MusicPrompt::named).collect(Collectors.joining("\n")))
				+ Quoted.block("request", wish);
		return Assignment.fitting(Music.class, Effort.QUICK, 4_000, Style.of(story, TASK.formatted(scene == null ? FOR_THE_STORY : HERE, fightingIn(story, scene) ? FIGHTING : IF_ANY)),
				room -> scene == null ? Material.everything(story, room) : Material.at(story, scene, scene.people(), room), request);
	}

	private static boolean fightingIn(Story story, SceneView scene) {
		return scene != null && story.evening().filter(evening -> scene.id().equals(evening.currentSceneId())).map(EveningView::battleId).isPresent();
	}

	private static String named(Track track) {
		return "- " + track.title() + (track.by().isEmpty() ? "" : ", " + track.by());
	}
}
