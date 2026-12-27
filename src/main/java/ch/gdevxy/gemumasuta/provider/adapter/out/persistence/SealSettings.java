package ch.gdevxy.gemumasuta.provider.adapter.out.persistence;

import java.util.Base64;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** @param secret 32 random bytes in Base64, which live outside the database */
@ConfigurationProperties("gemumasuta.provider")
record SealSettings(String secret) {

	private static final int LENGTH = 32;

	SealSettings {
		if (secret == null || decode(secret).length != LENGTH) {
			throw new IllegalArgumentException(
					"The keys of game masters cannot be kept safely: AI_KEYS_SECRET has to be 32 random bytes in Base64. Make it with: openssl rand -base64 32");
		}
	}

	SecretKey key() {
		return new SecretKeySpec(decode(secret), "AES");
	}

	private static byte[] decode(String secret) {
		try {
			return Base64.getDecoder().decode(secret.strip());
		} catch (IllegalArgumentException _) {
			return new byte[0];
		}
	}

	@Override
	public String toString() {
		return "SealSettings[...]";
	}
}
