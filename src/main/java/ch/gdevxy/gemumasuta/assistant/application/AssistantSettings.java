package ch.gdevxy.gemumasuta.assistant.application;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param dailyLimit how often one game master may ask per day
 * @param quickTimeout while the table is waiting
 * @param carefulTimeout for a single call while preparing
 * @param parallelCalls how many parts of one story are written at the same time
 */
@ConfigurationProperties("gemumasuta.assistant")
public record AssistantSettings(int dailyLimit, Duration quickTimeout, Duration carefulTimeout, int parallelCalls) {
}
