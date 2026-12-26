package ch.gdevxy.gemumasuta.identity.domain;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Collection;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/** Where access may be sent to: to the host an assistant publishes its document on, or to the game master's own computer. */
public final class AccessAddress {

	private static final Set<String> THIS_COMPUTER = Set.of("localhost", "127.0.0.1");
	private static final int LONGEST = 500;

	private AccessAddress() {
	}

	static boolean isAllowed(@Nullable String address, String document) {
		var uri = plain(address);
		return uri != null && (isLocal(uri) || "https".equals(uri.getScheme()) && uri.getRawAuthority().equals(URI.create(document).getRawAuthority()));
	}

	/** An assistant on the game master's own computer gets another port each time. Everything else has to be as published. */
	public static boolean isPublished(@Nullable String address, Collection<String> published) {
		var asked = plain(address);
		if (asked == null) {
			return false;
		}
		return published.contains(address) || isLocal(asked) && published.stream().map(AccessAddress::plain)
				.anyMatch(known -> known != null && isLocal(known) && known.getHost().equals(asked.getHost()) && known.getRawPath().equals(asked.getRawPath()));
	}

	static boolean isThisComputer(String host) {
		return THIS_COMPUTER.contains(host);
	}

	private static boolean isLocal(URI uri) {
		return "http".equals(uri.getScheme()) && isThisComputer(uri.getHost());
	}

	private static @Nullable URI plain(@Nullable String address) {
		if (address == null || address.length() > LONGEST) {
			return null;
		}
		try {
			var uri = new URI(address);
			boolean plain = uri.getHost() != null && uri.getRawUserInfo() == null && uri.getRawQuery() == null && uri.getRawFragment() == null
					&& uri.toASCIIString().equals(address);
			return plain ? uri : null;
		} catch (URISyntaxException e) {
			return null;
		}
	}
}
