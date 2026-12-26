package ch.gdevxy.gemumasuta.play.domain;

public enum Side {

	PLAYERS, FOES;

	Side other() {
		return this == PLAYERS ? FOES : PLAYERS;
	}
}
