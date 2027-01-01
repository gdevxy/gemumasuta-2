package ch.gdevxy.gemumasuta.identity.application;

import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.identity.domain.ProviderPictures;
import ch.gdevxy.gemumasuta.identity.domain.SignInPictures;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.net.URI;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/** What game masters look like where they sign in. Copied, so that no browser has to ask the provider. */
@Service
@RequiredArgsConstructor
@Slf4j
public class PicturesOfWays {

	private final ProviderPictures providers;
	private final SignInPictures pictures;

	/**
	 * Asks the provider, so it is never called within a transaction. Nobody is kept out because of a picture.
	 *
	 * @param address empty when they have no picture there
	 */
	public void bringAlong(ExternalIdentity identity, Optional<URI> address) {
		try {
			if (address.isEmpty()) {
				pictures.drop(identity);
			} else {
				providers.read(address.get()).ifPresent(picture -> pictures.keep(identity, picture));
			}
		} catch (RuntimeException e) {
			log.warn("The picture from {} could not be brought along", identity.provider(), e);
		}
	}

	public byte[] show(GmId gm, UUID id) {
		return pictures.find(gm, id).orElseThrow(() -> new NotFoundException("Picture"));
	}
}
