package ch.gdevxy.gemumasuta.shared;

/** Other contexts delete what they hold for this game master when they hear this. It can come twice. */
public record AccountRemoved(GmId gm) {
}
