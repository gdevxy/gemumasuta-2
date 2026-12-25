package ch.gdevxy.gemumasuta.script;

/** Other contexts delete what they hold for this session when they hear this. */
public record SessionRemoved(SessionId sessionId) {
}
