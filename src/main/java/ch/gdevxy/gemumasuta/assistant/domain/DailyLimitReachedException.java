package ch.gdevxy.gemumasuta.assistant.domain;

public class DailyLimitReachedException extends RuntimeException {

	public DailyLimitReachedException() {
		super("This takes more help than the assistant has left for you today. It starts fresh tomorrow.");
	}
}
