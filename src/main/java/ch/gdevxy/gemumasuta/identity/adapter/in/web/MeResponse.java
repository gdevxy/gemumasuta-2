package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.Vignette;

record MeResponse(String name, String email, Vignette vignette) {

	static MeResponse of(Account account) {
		return new MeResponse(account.name(), account.profile().email(), account.look().vignette());
	}
}
