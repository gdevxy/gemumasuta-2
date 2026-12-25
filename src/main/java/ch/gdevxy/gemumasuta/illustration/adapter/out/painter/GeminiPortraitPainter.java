package ch.gdevxy.gemumasuta.illustration.adapter.out.painter;

import ch.gdevxy.gemumasuta.illustration.application.IllustrationSettings;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import com.google.genai.errors.ApiException;
import java.net.ConnectException;
import java.net.UnknownHostException;
import java.time.Duration;
import java.util.Base64;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.image.ImageGeneration;
import org.springframework.ai.image.ImageModel;
import org.springframework.ai.image.ImagePrompt;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.stereotype.Component;

/** The model and the picture's proportions come from spring.ai.google.genai.image. */
@Slf4j
@Component
class GeminiPortraitPainter implements PortraitPainter {

	private static final String NO_KEY = "not-configured";

	private final ImageModel model;
	private final Duration timeout;
	private final boolean available;
	private final ExecutorService threads = Executors.newVirtualThreadPerTaskExecutor();

	GeminiPortraitPainter(ImageModel model, IllustrationSettings settings, @Value("${spring.ai.google.genai.api-key:}") String key) {
		this.model = model;
		this.timeout = settings.paintingTimeout();
		this.available = !key.isBlank() && !key.equals(NO_KEY);
	}

	@Override
	public boolean isAvailable() {
		return available;
	}

	@Override
	public Painting paint(String description) {
		var content = askInTime(description);
		var format = ImageFormat.of(content).orElseThrow(PaintingFailedException::noPicture);
		return new Painting(content, format);
	}

	/** The Google client has no deadline of its own. Interrupting its virtual thread closes the connection. */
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
			throw failure(NestedExceptionUtils.getMostSpecificCause(e));
		} finally {
			answer.cancel(true);
		}
	}

	private byte[] ask(String description) {
		return model.call(new ImagePrompt(description)).getResults().stream()
				.map(ImageGeneration::getOutput)
				.filter(image -> image.getB64Json() != null)
				.findFirst()
				.map(image -> Base64.getDecoder().decode(image.getB64Json()))
				.orElseThrow(PaintingFailedException::noPicture);
	}

	/** Logs only what kind of failure it was, because its message may quote the game master's text. */
	private static PaintingFailedException failure(Throwable cause) {
		if (cause instanceof ApiException answer) {
			log.warn("No portrait: the provider answered {}", answer.code());
			return isRefusal(answer) ? PaintingFailedException.refused(cause) : PaintingFailedException.noAnswer(cause);
		}
		log.warn("No portrait: {}", cause.getClass().getName());
		if (cause instanceof PaintingFailedException known) {
			return known;
		}
		return isUnreachable(cause) ? PaintingFailedException.unreachable(cause) : PaintingFailedException.noAnswer(cause);
	}

	private static boolean isRefusal(ApiException answer) {
		return answer.code() >= 400 && answer.code() < 500;
	}

	private static boolean isUnreachable(Throwable cause) {
		return cause instanceof ConnectException || cause instanceof UnknownHostException;
	}
}
