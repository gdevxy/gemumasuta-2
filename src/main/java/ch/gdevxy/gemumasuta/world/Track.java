package ch.gdevxy.gemumasuta.world;

import ch.gdevxy.gemumasuta.shared.Inputs;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.List;
import java.util.UUID;

/**
 * A piece of music that exists somewhere else. Mirrors {@code Track} in frontend/src/api/contract.ts.
 *
 * @param why what it is good for
 * @param link an https address the game master gave, or null
 */
public record Track(UUID id, String title, String by, String why, String link, During during) {

	public enum During { SCENE, FIGHT }

	public static final int MOST = 20;
	public static final int LONGEST_NAME = 200;
	private static final int LONGEST_WHY = 500;
	private static final int LONGEST_LINK = 1000;

	/**
	 * Checks what a game master wrote.
	 *
	 * @param music null when nothing was said about it, and then the answer is null too
	 */
	public static List<Track> written(List<Track> music) {
		return music == null ? null : Inputs.list("Pieces of music", music, MOST).stream().map(Track::checked).toList();
	}

	private Track checked() {
		return new Track(id == null ? UUID.randomUUID() : id,
				Inputs.requiredText("The title of a piece of music", title, LONGEST_NAME),
				Inputs.text("Who a piece of music is by", by, LONGEST_NAME),
				Inputs.text("Why a piece of music fits", why, LONGEST_WHY),
				checkedLink(Inputs.text("The address of a piece of music", link, LONGEST_LINK)),
				during == null ? During.SCENE : during);
	}

	private static String checkedLink(String link) {
		if (link.isEmpty()) {
			return null;
		}
		if (!leadsToAPage(link)) {
			throw new InvalidInputException("The address of a piece of music has to start with https:// and lead to a page");
		}
		return link;
	}

	private static boolean leadsToAPage(String link) {
		try {
			var address = new URI(link);
			return "https".equalsIgnoreCase(address.getScheme()) && address.getHost() != null && address.getUserInfo() == null;
		} catch (URISyntaxException _) {
			return false;
		}
	}
}
