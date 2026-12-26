package ch.gdevxy.gemumasuta.identity.application;

import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/** Client ids and the states of questions are random values in base64url. Anything else was not issued here, and is not worth looking up or keeping. */
public final class IssuedValue {

	private static final Pattern SHAPE = Pattern.compile("[A-Za-z0-9_-]{1,64}={0,2}");

	private IssuedValue() {
	}

	public static boolean isPossible(@Nullable String value) {
		return value != null && SHAPE.matcher(value).matches();
	}
}
