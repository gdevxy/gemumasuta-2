package ch.gdevxy.gemumasuta.provider.adapter.out;

import java.net.ConnectException;
import java.net.UnknownHostException;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Stream;

/** Looks through the exceptions that Spring AI and the clients of the providers wrap around each other. */
public final class Causes {

	private Causes() {
	}

	public static <T extends Throwable> Optional<T> find(Class<T> type, Throwable failure) {
		return Stream.iterate(failure, Objects::nonNull, Throwable::getCause).filter(type::isInstance).map(type::cast).findFirst();
	}

	public static boolean neverSent(Throwable failure) {
		return find(ConnectException.class, failure).isPresent() || find(UnknownHostException.class, failure).isPresent();
	}
}
