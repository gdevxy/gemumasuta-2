package ch.gdevxy.gemumasuta.identity.application;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import java.util.HashSet;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

@IdentityTest
class SignInTest {

	@Autowired
	SignIn signIn;

	@Test
	void simultaneous_first_sign_ins_open_one_account() throws Exception {
		var identity = new ExternalIdentity("github", UUID.randomUUID().toString());
		var attempts = IntStream.range(0, 8)
				.<Callable<Account>>mapToObj(attempt -> () -> signIn.with(identity, new Account.Profile("Nova", null)))
				.toList();

		var accounts = new HashSet<Account>();
		try (var visitors = Executors.newFixedThreadPool(attempts.size())) {
			for (var signedIn : visitors.invokeAll(attempts)) {
				accounts.add(signedIn.get());
			}
		}

		assertThat(accounts).hasSize(1);
	}
}
