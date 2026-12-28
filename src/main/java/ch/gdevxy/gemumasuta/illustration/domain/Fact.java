package ch.gdevxy.gemumasuta.illustration.domain;

/** One line of a description for a painter. */
final class Fact {

	private static final int LONGEST = 1200;

	private Fact() {
	}

	/** @return null when there is nothing to tell. What is told can never close the tags around it */
	static String of(String label, String value) {
		if (value == null || value.isBlank()) {
			return null;
		}
		var plain = value.replaceAll("[<>\\s]+", " ").strip();
		return label + ": " + plain.substring(0, Math.min(plain.length(), LONGEST));
	}
}
