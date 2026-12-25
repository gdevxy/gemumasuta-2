package ch.gdevxy.gemumasuta.script;

import java.util.UUID;

public record Foe(UUID personId, String name, int x, int y) {

	public Spot spot() {
		return new Spot(x, y);
	}
}
