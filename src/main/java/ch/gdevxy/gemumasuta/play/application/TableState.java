package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.domain.TableView;

/** @param version tells which of two states is newer. It stays on the server, because it counts hidden changes too */
public record TableState(long version, TableView view) {
}
