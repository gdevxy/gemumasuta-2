package ch.gdevxy.gemumasuta.provider.adapter.out.persistence;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Optional;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/** Encrypts keys as {@code version | nonce | ciphertext}, bound to their game master and provider, so that a copied row is useless elsewhere. */
@Slf4j
@Component
class Seal {

	private static final byte VERSION = 1;
	private static final int NONCE_BYTES = 12;
	private static final int HEADER_BYTES = 1 + NONCE_BYTES;
	private static final int TAG_BITS = 128;

	private final SecureRandom random = new SecureRandom();
	private final SecretKey secret;

	Seal(SealSettings settings) {
		this.secret = settings.key();
	}

	byte[] close(GmId gm, AiProvider provider, ApiKey key) {
		var nonce = new byte[NONCE_BYTES];
		random.nextBytes(nonce);
		try {
			var ciphertext = cipher(Cipher.ENCRYPT_MODE, nonce, gm, provider).doFinal(key.value().getBytes(StandardCharsets.UTF_8));
			return ByteBuffer.allocate(HEADER_BYTES + ciphertext.length).put(VERSION).put(nonce).put(ciphertext).array();
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException("A key could not be encrypted", e);
		}
	}

	/** @return empty when it was sealed with another secret, or for somebody else */
	Optional<ApiKey> open(GmId gm, AiProvider provider, byte[] sealed) {
		if (sealed.length <= HEADER_BYTES || sealed[0] != VERSION) {
			return unopened(provider);
		}
		var nonce = Arrays.copyOfRange(sealed, 1, HEADER_BYTES);
		var ciphertext = Arrays.copyOfRange(sealed, HEADER_BYTES, sealed.length);
		try {
			var value = cipher(Cipher.DECRYPT_MODE, nonce, gm, provider).doFinal(ciphertext);
			return Optional.of(new ApiKey(new String(value, StandardCharsets.UTF_8)));
		} catch (GeneralSecurityException _) {
			return unopened(provider);
		}
	}

	private static Optional<ApiKey> unopened(AiProvider provider) {
		log.warn("A stored key for {} cannot be opened and counts as missing. Was AI_KEYS_SECRET changed?", provider);
		return Optional.empty();
	}

	private Cipher cipher(int mode, byte[] nonce, GmId gm, AiProvider provider) throws GeneralSecurityException {
		var cipher = Cipher.getInstance("AES/GCM/NoPadding");
		cipher.init(mode, secret, new GCMParameterSpec(TAG_BITS, nonce));
		cipher.updateAAD((gm.value() + "/" + provider.name()).getBytes(StandardCharsets.UTF_8));
		return cipher;
	}
}
