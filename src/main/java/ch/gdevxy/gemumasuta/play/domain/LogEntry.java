package ch.gdevxy.gemumasuta.play.domain;

import java.util.UUID;

/** @param about the secret this sentence is about, so that it can be taken back, or null */
public record LogEntry(String text, UUID about) {

	static LogEntry of(String text) {
		return new LogEntry(text, null);
	}
}
