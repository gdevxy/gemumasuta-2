package ch.gdevxy.gemumasuta.illustration.adapter.out.painter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PaintingFailedException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.ai.image.Image;
import org.springframework.ai.image.ImageGeneration;
import org.springframework.ai.image.ImageModel;
import org.springframework.ai.image.ImageResponse;

class GeminiPortraitPainterTest {

	@ParameterizedTest
	@ValueSource(strings = {"", " ", "not-configured"})
	void without_a_key_there_is_no_painter(String key) {
		assertThat(new GeminiPortraitPainter(answering("x"), key).isAvailable()).isFalse();
	}

	@ParameterizedTest
	@CsvSource({"'\u0089PNG\r\n rest',PNG", "'\u00FF\u00D8\u00FF rest',JPEG", "RIFF1234WEBPrest,WEBP"})
	void the_format_is_read_from_the_picture_itself(String content, ImageFormat format) {
		var painting = new GeminiPortraitPainter(answering(content), "key").paint("someone");

		assertThat(painting.format()).isEqualTo(format);
		assertThat(painting.content()).isEqualTo(content.getBytes(StandardCharsets.ISO_8859_1));
	}

	@Test
	void anything_but_a_picture_is_a_failure_the_gm_can_understand() {
		assertThatThrownBy(() -> new GeminiPortraitPainter(answering("<svg onload='x'/>"), "key").paint("someone"))
				.isInstanceOf(PaintingFailedException.class).hasMessageContaining("returned no picture");
		assertThatThrownBy(() -> new GeminiPortraitPainter(prompt -> new ImageResponse(List.of()), "key").paint("someone"))
				.isInstanceOf(PaintingFailedException.class).hasMessageContaining("returned no picture");
	}

	@Test
	void a_failing_provider_is_a_failure_the_gm_can_understand() {
		ImageModel broken = prompt -> {
			throw new IllegalStateException("quota");
		};

		assertThatThrownBy(() -> new GeminiPortraitPainter(broken, "key").paint("someone"))
				.isInstanceOf(PaintingFailedException.class).hasMessage("The painter did not answer. Try again in a moment.");
	}

	private static ImageModel answering(String content) {
		var encoded = Base64.getEncoder().encodeToString(content.getBytes(StandardCharsets.ISO_8859_1));
		return prompt -> new ImageResponse(List.of(new ImageGeneration(new Image(null, encoded))));
	}
}
