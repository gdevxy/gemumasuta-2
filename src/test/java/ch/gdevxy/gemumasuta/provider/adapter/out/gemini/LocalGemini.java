package ch.gdevxy.gemumasuta.provider.adapter.out.gemini;

import ch.gdevxy.gemumasuta.provider.application.ClientFactory;
import java.net.URI;

/** The real client, talking to a server of the test. */
public final class LocalGemini {

	private LocalGemini() {
	}

	public static ClientFactory at(String address, String textModel, String imageModel) {
		return new GeminiClients(new GeminiSettings(URI.create(address), textModel, imageModel));
	}
}
