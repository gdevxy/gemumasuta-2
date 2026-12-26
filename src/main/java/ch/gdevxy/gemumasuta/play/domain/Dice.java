package ch.gdevxy.gemumasuta.play.domain;

@FunctionalInterface
public interface Dice {

	/** @return the result of one die with that many sides */
	int roll(int sides);
}
