package ch.gdevxy.gemumasuta.illustration.adapter.out.painter;

import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import ch.gdevxy.gemumasuta.provider.AiClient;
import java.time.Duration;
import java.util.Base64;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.image.ImageGeneration;
import org.springframework.ai.image.ImagePrompt;

@Slf4j
@RequiredArgsConstructor
class ClientPainter implements PortraitPainter {

	private final AiClient client;
	private final Duration timeout;
	private final ExecutorService threads;

	@Override
	public Painting paint(String description) {
		var content = askInTime(description);
		var format = ImageFormat.of(content).orElseThrow(PaintingFailedException::noPicture);
		return new Painting(content, format);
	}

	/** Interrupting its virtual thread closes the connection. */
	private byte[] askInTime(String description) {
		var answer = threads.submit(() -> ask(description));
		try {
			return answer.get(timeout.toMillis(), TimeUnit.MILLISECONDS);
		} catch (TimeoutException e) {
			log.warn("No portrait within {}", timeout);
			throw PaintingFailedException.noAnswer(e);
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw PaintingFailedException.noAnswer(e);
		} catch (ExecutionException e) {
			throw e.getCause() instanceof PaintingFailedException known ? known : failure(e.getCause());
		} finally {
			answer.cancel(true);
		}
	}

	private byte[] ask(String description) {
		return client.images().call(new ImagePrompt(description)).getResults().stream()
				.map(ImageGeneration::getOutput)
				.filter(image -> image.getB64Json() != null)
				.findFirst()
				.map(image -> Base64.getDecoder().decode(image.getB64Json()))
				.orElseThrow(PaintingFailedException::noPicture);
	}

	/** Logs only what kind of failure it was, because its message may quote the game master's text. */
	private PaintingFailedException failure(Throwable cause) {
		var trouble = client.troubleIn(cause);
		log.warn("No portrait from {}: {}, {}", client.provider(), trouble, cause.getClass().getName());
		return switch (trouble) {
			case KEY_REFUSED -> PaintingFailedException.keyRefused(client.provider(), cause);
			case NO_CREDIT -> PaintingFailedException.noCredit(client.provider(), cause);
			case NOT_ALLOWED -> PaintingFailedException.notAllowed(client.provider(), cause);
			case NO_BILLING -> PaintingFailedException.noBilling(client.provider(), cause);
			case DAY_USED_UP -> PaintingFailedException.dayUsedUp(client.provider(), cause);
			case TURNED_DOWN -> PaintingFailedException.refused(cause);
			case BUSY -> PaintingFailedException.busy(cause);
			case UNREACHABLE -> PaintingFailedException.unreachable(cause);
			case UNKNOWN -> PaintingFailedException.noAnswer(cause);
		};
	}

	@Override
	public void close() {
		client.close();
	}
}
