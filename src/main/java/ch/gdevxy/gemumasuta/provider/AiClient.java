package ch.gdevxy.gemumasuta.provider;

import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.image.ImageModel;

/** Works with the key of one game master, for one piece of work. It never repeats a request by itself. */
public interface AiClient extends AutoCloseable {

	enum Thinking {
		LOW, MEDIUM, HIGH
	}

	AiProvider provider();

	ChatModel chat();

	/** @param longestAnswer in tokens, thinking included */
	ChatOptions.Builder<?> writing(Thinking thinking, int longestAnswer);

	/** Paints in portrait format, and answers in Base64. */
	ImageModel images();

	/** @param cause what {@link #chat()} or {@link #images()} threw. Its message may quote the story or the key, so it belongs in no log */
	Trouble troubleIn(Throwable cause);

	@Override
	void close();
}
