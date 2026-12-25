package ch.gdevxy.gemumasuta.assistant.domain;

/**
 * @param each how many calls one game master may cause per day
 * @param together how many all of them may cause, because one key pays for everybody
 */
public record DailyLimit(int each, int together) {
}
