package ch.gdevxy.gemumasuta.play.domain;

import java.security.SecureRandom;
import java.util.Base64;

/** Whoever knows the code sees the table, so nobody may guess it. */
final class TableCode {

	private static final SecureRandom RANDOM = new SecureRandom();
	private static final int BYTES = 24;

	private TableCode() {
	}

	static String unguessable() {
		var bytes = new byte[BYTES];
		RANDOM.nextBytes(bytes);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}
}
