package ch.gdevxy.gemumasuta.script;

/** What happened to a piece. Without a state it is as it was built: a door is closed, a light is on. ABSENT things only arrive later. */
public enum PieceState { OPEN, LOCKED, OFF, BROKEN, BURNING, ABSENT }
