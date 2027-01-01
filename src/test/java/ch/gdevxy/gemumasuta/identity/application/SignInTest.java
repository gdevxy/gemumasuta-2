package ch.gdevxy.gemumasuta.identity.application;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.identity.domain.Vignette;
import ch.gdevxy.gemumasuta.shared.Language;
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

	@Test
	void choosing_only_a_vignette_leaves_the_name_to_the_provider() {
		var identity = new ExternalIdentity("github", UUID.randomUUID().toString());
		var longName = "Nova ".repeat(20).strip();
		var account = signIn.with(identity, new Account.Profile(longName, null));

		signIn.change(account.id(), longName, Vignette.TAVERN, Language.FRENCH, null);
		var later = signIn.with(identity, new Account.Profile("Nova", null));

		assertThat(later.name()).isEqualTo("Nova");
		assertThat(later.look().vignette()).isEqualTo(Vignette.TAVERN);
		assertThat(later.language()).isEqualTo(Language.FRENCH);
	}
}
