package ch.gdevxy.gemumasuta.assistant.domain;

public class DailyLimitReachedException extends RuntimeException {

	public DailyLimitReachedException(int limit) {
		super("The assistant has already helped you " + limit + " times today, which is as often as it can. It is back tomorrow.");
	}
}
