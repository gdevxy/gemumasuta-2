package ch.gdevxy.gemumasuta.provider.adapter.out.gemini;

import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("gemumasuta.provider.gemini")
record GeminiSettings(URI baseUrl, String textModel, String imageModel) {
}
