package ch.gdevxy.gemumasuta.play.domain;

/**
 * Something the game master did during a fight, and can take back.
 *
 * @param version of the battle before it happened, which also puts steps in order
 * @param what happened, in the words of the game master
 */
public record Step(long version, String what, Battle.State before) {
}
