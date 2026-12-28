package ch.gdevxy.gemumasuta.script;

/**
 * What it is like outside at the moment of a scene.
 *
 * @param season null when nobody said
 * @param weather null when nobody said
 */
public record Atmosphere(DayTime time, Season season, Weather weather) {
}
