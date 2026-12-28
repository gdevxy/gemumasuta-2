package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import java.io.Serializable;
import java.time.Instant;

/**
 * A game master decided here to connect a way to sign in.
 *
 * @param gm the name of their principal
 */
record ConnectAttempt(String gm, String provider, Instant until) implements Serializable {
}
