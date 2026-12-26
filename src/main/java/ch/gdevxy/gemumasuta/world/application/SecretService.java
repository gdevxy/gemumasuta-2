package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.domain.Secret;
import ch.gdevxy.gemumasuta.world.domain.Secrets;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
public class SecretService {

	private final Secrets secrets;
	private final CampaignFinder finder;

	public SecretView add(GmId gm, CampaignId id, String text) {
		return add(gm, id, UUID.randomUUID(), text);
	}

	SecretView add(GmId gm, CampaignId id, UUID given, String text) {
		var campaign = finder.toChange(gm, id);
		campaign.checkRoomForSecrets(secrets.all(campaign).size() + 1);
		var secret = Secret.written(given, text);
		secrets.add(campaign, secret);
		return Views.of(secret);
	}

	public SecretView rewrite(GmId gm, CampaignId id, UUID secret, String text) {
		var campaign = finder.toChange(gm, id);
		secrets.find(campaign, secret).orElseThrow(SecretService::notFound);
		var rewritten = Secret.written(secret, text);
		secrets.update(campaign, rewritten);
		return Views.of(rewritten);
	}

	public void remove(GmId gm, CampaignId id, UUID secret) {
		if (!secrets.remove(finder.toChange(gm, id), secret)) {
			throw notFound();
		}
	}

	private static NotFoundException notFound() {
		return new NotFoundException("Secret");
	}
}
