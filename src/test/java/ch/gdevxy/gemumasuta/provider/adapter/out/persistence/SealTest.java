package ch.gdevxy.gemumasuta.provider.adapter.out.persistence;

import static ch.gdevxy.gemumasuta.provider.AiProvider.GEMINI;
import static ch.gdevxy.gemumasuta.provider.AiProvider.OPENAI;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Arrays;
import java.util.Base64;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Configuration;

@ExtendWith(OutputCaptureExtension.class)
class SealTest {

	private static final GmId GM = new GmId(UUID.randomUUID());
	private static final ApiKey KEY = ApiKey.typed("not-a-real-key-00004f2a");

	private final Seal seal = sealWith(1);

	@Test
	void what_was_sealed_opens_again() {
		assertThat(seal.open(GM, GEMINI, seal.close(GM, GEMINI, KEY))).contains(KEY);
	}

	@Test
	void the_same_key_never_looks_the_same_twice() {
		assertThat(seal.close(GM, GEMINI, KEY)).isNotEqualTo(seal.close(GM, GEMINI, KEY));
	}

	@Test
	void it_opens_only_for_its_game_master_and_provider() {
		var sealed = seal.close(GM, GEMINI, KEY);

		assertThat(seal.open(new GmId(UUID.randomUUID()), GEMINI, sealed)).isEmpty();
		assertThat(seal.open(GM, OPENAI, sealed)).isEmpty();
	}

	@Test
	void it_does_not_open_with_another_secret(CapturedOutput output) {
		assertThat(sealWith(2).open(GM, GEMINI, seal.close(GM, GEMINI, KEY))).isEmpty();

		assertThat(output).contains("GEMINI").doesNotContain(KEY.value(), GM.value().toString());
	}

	@Test
	void what_is_damaged_does_not_open() {
		var sealed = seal.close(GM, GEMINI, KEY);
		var otherVersion = sealed.clone();
		otherVersion[0]++;
		var changed = sealed.clone();
		changed[sealed.length - 1]++;

		assertThat(Stream.of(new byte[0], Arrays.copyOf(sealed, 5), otherVersion, changed))
				.allSatisfy(damaged -> assertThat(seal.open(GM, GEMINI, damaged)).isEmpty());
	}

	@ParameterizedTest
	@MethodSource
	void without_a_secret_nothing_starts(String secret) {
		assertThatThrownBy(() -> new SealSettings(secret)).isInstanceOf(IllegalArgumentException.class).hasMessageContaining("AI_KEYS_SECRET");
	}

	static Stream<String> without_a_secret_nothing_starts() {
		return Stream.of(null, "", " ", "not Base64!", secret(1, 31), secret(1, 33));
	}

	@Test
	void production_refuses_to_start_without_the_secret() {
		var production = new ApplicationContextRunner().withUserConfiguration(Settings.class)
				.withInitializer(new ConfigDataApplicationContextInitializer())
				.withPropertyValues("spring.profiles.active=production");

		production.withPropertyValues("AI_KEYS_SECRET=")
				.run(context -> assertThat(context).getFailure().rootCause().hasMessageContaining("AI_KEYS_SECRET"));
		production.withPropertyValues("AI_KEYS_SECRET=" + secret(1, 32)).run(context -> assertThat(context).hasNotFailed());
	}

	@Test
	void the_secret_is_never_printed() {
		assertThat(new SealSettings(secret(1, 32)).toString()).doesNotContain(secret(1, 32));
	}

	static Seal sealWith(int secret) {
		return new Seal(new SealSettings(secret(secret, 32)));
	}

	private static String secret(int content, int length) {
		var secret = new byte[length];
		Arrays.fill(secret, (byte) content);
		return Base64.getEncoder().encodeToString(secret);
	}

	@Configuration(proxyBeanMethods = false)
	@EnableConfigurationProperties(SealSettings.class)
	static class Settings {
	}
}
