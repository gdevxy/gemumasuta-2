package ch.gdevxy.gemumasuta.assistant.domain;

/** How long the writer may think, and how many characters of material are worth reading for it. */
public enum Effort {

	/** The table is waiting. */
	QUICK(80_000),
	CAREFUL(240_000),
	/** Decisions that everything else is built on. */
	DEEP(240_000);

	private final int room;

	Effort(int room) {
		this.room = room;
	}

	public int room() {
		return room;
	}
}
