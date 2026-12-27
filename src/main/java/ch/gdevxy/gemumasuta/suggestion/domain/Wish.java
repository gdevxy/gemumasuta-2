package ch.gdevxy.gemumasuta.suggestion.domain;

import java.util.Map;

/**
 * New words for one thing in a story.
 *
 * @param readAs {@link Part#readAs()} of what the assistant read before it wrote this
 * @param words only the fields that become different. Of a sheet, only the values that do, and an empty one takes the value away
 * @param reason may be null
 */
public record Wish(Subject subject, String id, String readAs, Map<Field, Rows> words, String reason) {
}
