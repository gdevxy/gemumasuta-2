package ch.gdevxy.gemumasuta.provider.application;

import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.provider.domain.KeyNotTriedException;
import ch.gdevxy.gemumasuta.provider.domain.KeyRefusedException;
import ch.gdevxy.gemumasuta.provider.domain.KeyRing;
import ch.gdevxy.gemumasuta.provider.domain.KeyRings;
import ch.gdevxy.gemumasuta.shared.GmId;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/** Where a game master keeps their keys. */
@Slf4j
@Service
@RequiredArgsConstructor
public class KeyCabinet {

	private final KeyRings keyRings;
	private final OpenClients clients;

	public KeyRing of(GmId gm) {
		return keyRings.of(gm);
	}

	/** Keeps the key only when the provider knows it. An earlier key stays until then. */
	public KeyRing add(GmId gm, AiProvider provider, String typed) {
		var key = ApiKey.typed(typed);
		tryOut(provider, key);
		keyRings.put(gm, provider, key);
		return keyRings.of(gm);
	}

	public KeyRing remove(GmId gm, AiProvider provider) {
		keyRings.remove(gm, provider);
		return keyRings.of(gm);
	}

	public KeyRing choose(GmId gm, AiProvider painting, AiProvider writing) {
		keyRings.wish(gm, keyRings.of(gm).choosing(painting, writing).wishes());
		return keyRings.of(gm);
	}

	private void tryOut(AiProvider provider, ApiKey key) {
		var factory = clients.factoryOf(provider);
		try (var client = factory.open(key)) {
			tryOut(provider, factory, client);
		}
	}

	private static void tryOut(AiProvider provider, ClientFactory factory, AiClient client) {
		try {
			factory.check(client);
		} catch (RuntimeException e) {
			var trouble = client.troubleIn(e);
			log.info("A new key for {} was tried: {}", provider, trouble);
			switch (trouble) {
				case KEY_REFUSED -> throw KeyRefusedException.wrong(provider);
				case NOT_ALLOWED -> throw KeyRefusedException.notAllowed(provider);
				case UNREACHABLE, UNKNOWN, TURNED_DOWN -> throw new KeyNotTriedException(provider);
				case NO_BILLING, NO_CREDIT, DAY_USED_UP, BUSY -> { }
			}
		}
	}
}
