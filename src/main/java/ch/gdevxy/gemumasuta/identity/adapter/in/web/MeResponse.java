package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.domain.Account;

record MeResponse(String name, String email) {

	static MeResponse of(Account account) {
		return new MeResponse(account.profile().name(), account.profile().email());
	}
}
