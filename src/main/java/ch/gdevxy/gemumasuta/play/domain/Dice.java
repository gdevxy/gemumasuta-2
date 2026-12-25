package ch.gdevxy.gemumasuta.play.domain;

@FunctionalInterface
public interface Dice {

	/** @return the result of one six-sided die */
	int roll();
}
