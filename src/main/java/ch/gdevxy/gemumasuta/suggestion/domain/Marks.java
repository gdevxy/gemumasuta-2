package ch.gdevxy.gemumasuta.suggestion.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import java.util.List;

/** Short stand-ins for longer words, to tell later whether they are still the same. */
final class Marks {

	private Marks() {
	}

	static String of(List<List<String>> rows, int length) {
		var words = new StringBuilder();
		for (var row : rows) {
			row.forEach(cell -> words.append(cell.length()).append(':').append(cell));
			words.append(';');
		}
		try {
			var hash = MessageDigest.getInstance("SHA-256").digest(words.toString().getBytes(StandardCharsets.UTF_8));
			return Base64.getUrlEncoder().encodeToString(hash).substring(0, length);
		} catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}
}
