package ch.gdevxy.gemumasuta.provider;

public enum AiProvider {

	GEMINI("Gemini", "Google AI Studio", "Check at Google AI Studio whether its project has to be verified or has a problem with billing."),
	OPENAI("OpenAI", "OpenAI", "Verify your organisation there, or allow the key to %s.");

	private final String title;
	private final String place;
	private final String permission;

	AiProvider(String title, String place, String permission) {
		this.title = title;
		this.place = place;
		this.permission = permission;
	}

	/** @return the name that the game master knows it by */
	public String title() {
		return title;
	}

	/** @return where the game master looks after their key */
	public String place() {
		return place;
	}

	/** @return what the game master can do there when their key is fine but may not do this job yet */
	public String howToAllow(Job job) {
		return permission.formatted(job.verb());
	}
}
