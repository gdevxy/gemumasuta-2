package ch.gdevxy.gemumasuta.identity.domain;

/** An assistant that waits for a game master to let it in. {@code host} is where access will be sent to. */
public record Question(String assistant, String host) {

	/** Any program there can claim to be any assistant. */
	public boolean onThisComputer() {
		return AccessAddress.isThisComputer(host);
	}
}
