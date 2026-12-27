package ch.gdevxy.gemumasuta.suggestion.domain;

/**
 * Other words in the middle of a longer text.
 *
 * @param id of whatever the words are in
 * @param now what is written there, exactly
 * @param reason may be null
 */
public record Rewording(String id, String now, String instead, String reason) {
}
