package ch.gdevxy.gemumasuta.provider.adapter.out.openai;

import ch.gdevxy.gemumasuta.provider.application.ClientFactory;
import java.net.URI;

/** The real client, talking to a server of the test. */
public final class LocalOpenAi {

	private LocalOpenAi() {
	}

	public static ClientFactory at(String address, String textModel, String imageModel) {
		return new OpenAiClients(new OpenAiSettings(URI.create(address + "/v1"), textModel, imageModel));
	}
}
