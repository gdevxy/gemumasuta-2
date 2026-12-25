package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.DailyLimit;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param dailyCalls how many calls to the provider one game master may cause per day. A table answer usually takes one, a whole story about 15
 * @param dailyCallsTogether how many all game masters may cause per day, because one key pays for everybody
 * @param quickTimeout for a single call while the table is waiting
 * @param carefulTimeout for a single call while preparing
 * @param parallelCalls how many parts of one story are written at the same time
 */
@ConfigurationProperties("gemumasuta.assistant")
public record AssistantSettings(int dailyCalls, int dailyCallsTogether, Duration quickTimeout, Duration carefulTimeout, int parallelCalls) {

	DailyLimit dailyLimit() {
		return new DailyLimit(dailyCalls, dailyCallsTogether);
	}
}
