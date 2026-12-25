package ch.gdevxy.gemumasuta.script.application;

import ch.gdevxy.gemumasuta.script.SessionId;

public record SessionCard(SessionId id, int number, String title, int scenes) {
}
