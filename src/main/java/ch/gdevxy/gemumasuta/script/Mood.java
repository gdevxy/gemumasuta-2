package ch.gdevxy.gemumasuta.script;

/** Picks the backdrop of a scene unless it has its own picture. */
public enum Mood {

	STREET, INTERIOR, INDUSTRIAL, CLINICAL, OPEN_ROAD, SKYLINE, TAVERN, VILLAGE, FOREST, MOUNTAINS, DUNGEON, HALL,
	SALON("a gallery after closing, with tall windows"), CRYPT("a cellar somebody lives in"), CLUB("a night club under a railway arch"),
	CEMETERY("graves on a hill above a city"), FLAT("a small old flat above a shop");

	private final String shows;

	Mood() {
		this("");
	}

	Mood(String shows) {
		this.shows = shows;
	}

	/** Its name, and what it shows where the name alone could mislead, for whoever chooses without seeing it. */
	public String explained() {
		return shows.isEmpty() ? name() : name() + " (" + shows + ")";
	}
}
