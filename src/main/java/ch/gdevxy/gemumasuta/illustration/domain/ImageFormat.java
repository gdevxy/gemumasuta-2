package ch.gdevxy.gemumasuta.illustration.domain;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Optional;

/** The only formats served, recognised by their content and never by what someone claims. */
public enum ImageFormat {

	PNG("image/png"), JPEG("image/jpeg"), WEBP("image/webp");

	private final String mediaType;

	ImageFormat(String mediaType) {
		this.mediaType = mediaType;
	}

	public String mediaType() {
		return mediaType;
	}

	public static ImageFormat ofMediaType(String mediaType) {
		return Arrays.stream(values()).filter(format -> format.mediaType.equals(mediaType)).findFirst()
				.orElseThrow(() -> new IllegalArgumentException("Not a supported image: " + mediaType));
	}

	public static Optional<ImageFormat> of(byte[] content) {
		var start = new String(content, 0, Math.min(content.length, 12), StandardCharsets.ISO_8859_1);
		if (start.startsWith("\u0089PNG\r\n")) {
			return Optional.of(PNG);
		}
		if (start.startsWith("\u00FF\u00D8\u00FF")) {
			return Optional.of(JPEG);
		}
		if (start.startsWith("RIFF") && start.endsWith("WEBP")) {
			return Optional.of(WEBP);
		}
		return Optional.empty();
	}
}
