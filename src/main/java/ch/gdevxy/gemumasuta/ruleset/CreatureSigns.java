package ch.gdevxy.gemumasuta.ruleset;

import java.util.List;

/**
 * How the description of a creature looks in the books of a game. A hint, never a promise.
 *
 * @param signs regular expressions for things such a description has
 * @param enough how many different ones have to be there
 */
public record CreatureSigns(List<String> signs, int enough) {
}
