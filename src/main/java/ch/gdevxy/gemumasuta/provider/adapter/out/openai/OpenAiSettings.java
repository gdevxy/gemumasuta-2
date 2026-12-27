package ch.gdevxy.gemumasuta.provider.adapter.out.openai;

import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("gemumasuta.provider.openai")
record OpenAiSettings(URI baseUrl, String textModel, String imageModel) {
}
