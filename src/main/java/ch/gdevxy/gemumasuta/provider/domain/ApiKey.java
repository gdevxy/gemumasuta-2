package ch.gdevxy.gemumasuta.provider.domain;

import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.util.regex.Pattern;

public record ApiKey(String value) {

	private static final Pattern PLAUSIBLE = Pattern.compile("[\\x21-\\x7E]{20,300}");
	private static final int SHOWN = 4;

	public static ApiKey typed(String text) {
		var value = text == null ? "" : text.strip();
		if (!PLAUSIBLE.matcher(value).matches()) {
			throw new InvalidInputException("This doesn't look like a key. Copy it again from where you made it.");
		}
		return new ApiKey(value);
	}

	/** @return the only part that may be shown */
	public String ending() {
		return value.substring(value.length() - SHOWN);
	}

	@Override
	public String toString() {
		return "ApiKey[..." + ending() + "]";
	}
}
