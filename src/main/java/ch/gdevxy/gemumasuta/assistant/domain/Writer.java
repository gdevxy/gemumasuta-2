package ch.gdevxy.gemumasuta.assistant.domain;

/** Turns an assignment into a typed answer. The answer has the right shape, but its content is not checked. */
public interface Writer {

	boolean available();

	/**
	 * Asks the provider exactly once.
	 *
	 * @throws WriterUnavailableException when there is no usable answer in time
	 */
	<T> T write(Assignment<T> assignment);
}
