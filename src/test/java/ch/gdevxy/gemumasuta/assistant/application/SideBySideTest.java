package ch.gdevxy.gemumasuta.assistant.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

class SideBySideTest {

	private final SideBySide sideBySide = new SideBySide(new AssistantSettings(1, Duration.ZERO, Duration.ZERO, Duration.ZERO, 2));

	@Test
	void parts_run_at_the_same_time_and_keep_their_order() {
		CountDownLatch both = new CountDownLatch(2);

		assertThat(sideBySide.run(List.of(() -> met(both, "first"), () -> met(both, "second")))).containsExactly("first", "second");
	}

	@Test
	void the_first_failure_cancels_the_rest() throws InterruptedException {
		CountDownLatch started = new CountDownLatch(1);
		CountDownLatch cancelled = new CountDownLatch(1);

		assertThatThrownBy(() -> sideBySide.run(List.of(() -> {
			started.countDown();
			try {
				return new CountDownLatch(1).await(10, TimeUnit.SECONDS);
			} catch (InterruptedException e) {
				cancelled.countDown();
				throw e;
			}
		}, () -> {
			started.await();
			throw new IllegalStateException("broken");
		}))).isInstanceOf(IllegalStateException.class).hasMessage("broken");
		assertThat(cancelled.await(5, TimeUnit.SECONDS)).isTrue();
	}

	private static String met(CountDownLatch both, String name) throws InterruptedException {
		both.countDown();
		return both.await(5, TimeUnit.SECONDS) ? name : "alone";
	}
}
