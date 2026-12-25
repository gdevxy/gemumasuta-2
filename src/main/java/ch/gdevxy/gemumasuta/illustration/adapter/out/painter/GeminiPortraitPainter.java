package ch.gdevxy.gemumasuta.illustration.adapter.out.painter;

import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import java.util.Base64;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.image.Image;
import org.springframework.ai.image.ImageGeneration;
import org.springframework.ai.image.ImageModel;
import org.springframework.ai.image.ImagePrompt;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** The model and the picture's proportions come from spring.ai.google.genai.image. */
@Slf4j
@Component
class GeminiPortraitPainter implements PortraitPainter {

	private static final String NO_KEY = "not-configured";

	private final ImageModel model;
	private final boolean available;

	GeminiPortraitPainter(ImageModel model, @Value("${spring.ai.google.genai.api-key:}") String key) {
		this.model = model;
		this.available = !key.isBlank() && !key.equals(NO_KEY);
	}

	@Override
	public boolean isAvailable() {
		return available;
	}

	@Override
	public Painting paint(String description) {
		var content = ask(description);
		var format = ImageFormat.of(content).orElseThrow(PaintingFailedException::noPicture);
		return new Painting(content, format);
	}

	private byte[] ask(String description) {
		Image image;
		try {
			image = model.call(new ImagePrompt(description)).getResults().stream()
					.map(ImageGeneration::getOutput)
					.findFirst()
					.orElse(null);
		} catch (RuntimeException e) {
			log.warn("The painter failed", e);
			throw PaintingFailedException.noAnswer(e);
		}
		if (image == null || image.getB64Json() == null) {
			throw PaintingFailedException.noPicture();
		}
		return Base64.getDecoder().decode(image.getB64Json());
	}
}
