package ch.gdevxy.gemumasuta.identity.application;

import static ch.gdevxy.gemumasuta.identity.application.WaysToSignIn.Outcome.ANOTHER_OF_THIS_KIND;
import static ch.gdevxy.gemumasuta.identity.application.WaysToSignIn.Outcome.CONNECTED;
import static ch.gdevxy.gemumasuta.identity.application.WaysToSignIn.Outcome.NO_ACCOUNT;
import static ch.gdevxy.gemumasuta.identity.application.WaysToSignIn.Outcome.SOMEBODY_ELSES;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.awaitility.Awaitility.await;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.identity.domain.WayToSignIn;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@IdentityTest
@TestInstance(TestInstance.Lifecycle.PER_METHOD)
class WaysToSignInTest {

	private static final Account.Profile NOVA = new Account.Profile("Nova", "nova@example.org");
	private static final Account.Profile REYES = new Account.Profile("Nova Reyes", "reyes@example.org");

	@Autowired
	SignIn signIn;
	@Autowired
	WaysToSignIn ways;
	@Autowired
	Farewell farewell;
	@Autowired
	JdbcClient jdbc;
	@Autowired
	PlatformTransactionManager transactions;

	private final ExternalIdentity google = somebodyAt("google");
	private final ExternalIdentity github = somebodyAt("github");

	@Test
	void every_way_that_is_connected_leads_to_the_same_account() {
		var gm = signIn.with(google, NOVA).id();

		assertThat(ways.connect(gm, github, REYES)).isEqualTo(CONNECTED);

		assertThat(signIn.with(github, REYES).id()).isEqualTo(gm);
		assertThat(ways.of(gm)).extracting(WayToSignIn::identity).containsExactly(google, github);
		assertThat(ways.of(gm)).extracting(WayToSignIn::profile).containsExactly(NOVA, REYES);
	}

	@Test
	void the_name_follows_the_way_connected_first() {
		var gm = both();
		var renamed = new Account.Profile("Nova Prime", null);

		assertThat(signIn.with(google, renamed).profile()).isEqualTo(renamed);

		assertThat(signIn.account(gm).profile()).isEqualTo(renamed);
		assertThat(ways.of(gm).getFirst().profile()).isEqualTo(renamed);
	}

	@Test
	void signing_in_with_another_way_changes_neither_name_nor_email() {
		var gm = both();
		var renamed = new Account.Profile("N. Reyes", "n.reyes@example.org");

		assertThat(signIn.with(github, renamed).profile()).isEqualTo(NOVA);

		assertThat(signIn.account(gm).profile()).isEqualTo(NOVA);
		assertThat(ways.of(gm)).extracting(WayToSignIn::profile).containsExactly(NOVA, renamed);
	}

	@Test
	void when_the_first_is_removed_the_next_oldest_takes_over() {
		var gm = both();

		ways.remove(gm, "google");

		assertThat(signIn.account(gm).profile()).isEqualTo(REYES);
		assertThat(ways.of(gm)).extracting(WayToSignIn::identity).containsExactly(github);
		assertThat(signIn.with(google, NOVA).id()).isNotEqualTo(gm);
	}

	@Test
	void removing_another_than_the_first_keeps_the_name() {
		var gm = both();

		ways.remove(gm, "github");

		assertThat(signIn.account(gm).profile()).isEqualTo(NOVA);
	}

	@Test
	void the_last_way_cannot_be_removed() {
		var gm = both();
		ways.remove(gm, "google");

		assertThatExceptionOfType(InvalidInputException.class).isThrownBy(() -> ways.remove(gm, "github"));

		assertThat(signIn.with(github, REYES).id()).isEqualTo(gm);
	}

	@Test
	void removing_what_is_gone_already_changes_nothing() {
		var gm = both();
		ways.remove(gm, "google");

		ways.remove(gm, "google");

		assertThat(ways.of(gm)).hasSize(1);
	}

	@Test
	void two_removals_at_the_same_time_leave_one() throws Exception {
		var gm = both();

		var answers = whileSomebodyHolds(gm, () -> removal(gm, "google"), () -> removal(gm, "github"));

		assertThat(answers).containsExactlyInAnyOrder("removed", "refused");
		assertThat(ways.of(gm)).hasSize(1);
		assertThat(signIn.account(gm).profile()).isEqualTo(ways.of(gm).getFirst().profile());
	}

	@Test
	void one_account_has_at_most_one_way_of_each_kind() throws Exception {
		var gm = both();
		var another = somebodyAt("github");

		assertThat(ways.connect(gm, another, REYES)).isEqualTo(ANOTHER_OF_THIS_KIND);

		assertThat(ways.of(gm)).extracting(WayToSignIn::identity).containsExactly(google, github);
		assertThat(signIn.with(another, REYES).id()).isNotEqualTo(gm);
	}

	@Test
	void two_of_the_same_kind_at_the_same_time_leave_one() throws Exception {
		var gm = signIn.with(google, NOVA).id();
		var another = somebodyAt("github");

		var answers = whileSomebodyHolds(gm, () -> ways.connect(gm, github, REYES), () -> ways.connect(gm, another, REYES));

		assertThat(answers).containsExactlyInAnyOrder(CONNECTED, ANOTHER_OF_THIS_KIND);
		assertThat(ways.of(gm)).hasSize(2);
	}

	@Test
	void connecting_what_is_connected_already_changes_nothing() {
		var gm = both();
		var before = ways.of(gm);

		assertThat(ways.connect(gm, google, REYES)).isEqualTo(CONNECTED);

		assertThat(ways.of(gm)).isEqualTo(before).hasSize(2);
		assertThat(signIn.account(gm).profile()).isEqualTo(NOVA);
	}

	@Test
	void a_way_that_belongs_to_somebody_else_stays_theirs() {
		var gm = signIn.with(google, NOVA).id();
		var other = signIn.with(github, REYES).id();

		assertThat(ways.connect(gm, github, REYES)).isEqualTo(SOMEBODY_ELSES);

		assertThat(signIn.with(github, REYES).id()).isEqualTo(other);
		assertThat(ways.of(gm)).extracting(WayToSignIn::identity).containsExactly(google);
	}

	@Test
	void connecting_to_an_account_that_is_being_deleted_leaves_nothing() throws Exception {
		var gm = signIn.with(google, NOVA).id();
		try (var background = Executors.newVirtualThreadPerTaskExecutor()) {
			var connecting = new TransactionTemplate(transactions).execute(_ -> {
				farewell.close(gm);
				var started = background.submit(() -> ways.connect(gm, github, REYES));
				awaitWaiting(1);
				return started;
			});

			assertThat(connecting.get()).isEqualTo(NO_ACCOUNT);
		}
		assertThat(isKnown(github)).isFalse();
	}

	@Test
	void deleting_an_account_that_is_being_connected_leaves_nothing() throws Exception {
		var gm = signIn.with(google, NOVA).id();
		try (var background = Executors.newVirtualThreadPerTaskExecutor()) {
			var deleting = new TransactionTemplate(transactions).execute(_ -> {
				assertThat(ways.connect(gm, github, REYES)).isEqualTo(CONNECTED);
				var started = background.submit(() -> farewell.close(gm));
				awaitWaiting(1);
				return started;
			});
			deleting.get();
		}
		assertThat(isKnown(google)).isFalse();
		assertThat(isKnown(github)).isFalse();
	}

	@Test
	void a_way_that_the_version_before_stored_shows_the_name_of_the_account() {
		var gm = UUID.randomUUID();
		jdbc.sql("INSERT INTO identity.account (id, name, email) VALUES (:id, 'Nova', 'nova@example.org')").param("id", gm).update();
		jdbc.sql("INSERT INTO identity.external_identity (provider, subject, account_id) VALUES ('google', :subject, :id)")
				.param("subject", google.subject()).param("id", gm).update();

		var way = ways.of(new GmId(gm)).getFirst();

		assertThat(way.profile()).isEqualTo(NOVA);
		assertThat(way.since()).isNotNull();
		assertThat(signIn.with(google, REYES).profile()).isEqualTo(REYES);
		assertThat(ways.of(new GmId(gm)).getFirst().profile()).isEqualTo(REYES);
	}

	private GmId both() {
		var gm = signIn.with(google, NOVA).id();
		ways.connect(gm, github, REYES);
		return gm;
	}

	private String removal(GmId gm, String provider) {
		try {
			ways.remove(gm, provider);
			return "removed";
		} catch (InvalidInputException _) {
			return "refused";
		}
	}

	/** Lets all of them get as far as the account before any of them goes on. */
	@SafeVarargs
	private <T> List<T> whileSomebodyHolds(GmId gm, Callable<T>... tasks) throws ExecutionException, InterruptedException {
		try (var background = Executors.newVirtualThreadPerTaskExecutor()) {
			var started = new ArrayList<Future<T>>();
			new TransactionTemplate(transactions).executeWithoutResult(_ -> {
				jdbc.sql("SELECT id FROM identity.account WHERE id = :id FOR UPDATE").param("id", gm.value()).query(UUID.class).single();
				for (var task : tasks) {
					started.add(background.submit(task));
				}
				awaitWaiting(tasks.length);
			});
			var answers = new ArrayList<T>();
			for (var answer : started) {
				answers.add(answer.get());
			}
			return answers;
		}
	}

	private void awaitWaiting(int most) {
		await().atMost(Duration.ofSeconds(10)).until(() -> jdbc.sql("SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND datname = current_database()")
				.query(Integer.class).single() == most);
	}

	private boolean isKnown(ExternalIdentity identity) {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM identity.external_identity WHERE provider = :provider AND subject = :subject)")
				.param("provider", identity.provider()).param("subject", identity.subject()).query(Boolean.class).single();
	}

	private static ExternalIdentity somebodyAt(String provider) {
		return new ExternalIdentity(provider, UUID.randomUUID().toString());
	}
}
