package ch.gdevxy.gemumasuta.assistant.domain;

/** Turns an assignment into a typed answer. The answer has the right shape, but its content is not checked. */
public interface Writer extends AutoCloseable {

	/**
	 * Asks the provider exactly once.
	 *
	 * @throws WriterUnavailableException when there is no usable answer in time
	 */
	<T> T write(Assignment<T> assignment);

	@Override
	void close();
}
