package ch.gdevxy.gemumasuta.play.application;

/** The screens players are watching. Telling them must neither block nor fail. */
public interface TableAudience {

	void show(String tableCode, TableState state);

	void close(String tableCode);
}
