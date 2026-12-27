package ch.gdevxy.gemumasuta.provider.application;

import ch.gdevxy.gemumasuta.provider.AiAccess;
import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.provider.domain.KeyRing;
import ch.gdevxy.gemumasuta.provider.domain.KeyRings;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
class OpenClients implements AiAccess {

	private final KeyRings keyRings;
	private final List<ClientFactory> factories;

	@Override
	public boolean has(GmId gm, Job job) {
		return keyRings.of(gm).doing(job).isPresent();
	}

	@Override
	public Optional<AiClient> open(GmId gm, Job job) {
		var ring = keyRings.of(gm);
		return ring.doing(job).flatMap(provider -> open(ring, provider));
	}

	@Override
	public Optional<AiClient> open(GmId gm, AiProvider provider) {
		return open(keyRings.of(gm), provider);
	}

	private Optional<AiClient> open(KeyRing ring, AiProvider provider) {
		return Optional.ofNullable(ring.keys().get(provider)).map(key -> factoryOf(provider).open(key));
	}

	ClientFactory factoryOf(AiProvider provider) {
		return factories.stream().filter(factory -> factory.provider() == provider).findFirst().orElseThrow();
	}
}
