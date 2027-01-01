package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Vignette;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.UUID;

record MeResponse(UUID id, String name, String email, Vignette vignette, Language language, Account.Picture picture) {

	static MeResponse of(Account account) {
		return new MeResponse(account.id().value(), account.name(), account.profile().email(), account.look().vignette(), account.language(),
				account.look().picture());
	}
}
