package ch.gdevxy.gemumasuta.provider.adapter.out.persistence;

import static ch.gdevxy.gemumasuta.provider.AiProvider.GEMINI;
import static ch.gdevxy.gemumasuta.provider.AiProvider.OPENAI;
import static ch.gdevxy.gemumasuta.provider.Job.PAINTING;
import static ch.gdevxy.gemumasuta.provider.Job.WRITING;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import ch.gdevxy.gemumasuta.provider.ProviderTest;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.provider.domain.KeyRings;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

@ProviderTest
class JdbcKeyRingsTest {

	private static final ApiKey KEY = ApiKey.typed("not-a-real-key-00004f2a");
	private static final ApiKey OTHER = ApiKey.typed("not-a-real-key-0000beef");

	@Autowired
	KeyRings keyRings;
	@Autowired
	JdbcClient jdbc;
	@Autowired
	TransactionTemplate transaction;

	private GmId gm;

	@BeforeEach
	void a_game_master_without_keys() {
		gm = new GmId(UUID.randomUUID());
	}

	@Test
	void a_key_comes_back_as_it_was_typed() {
		keyRings.put(gm, GEMINI, KEY);

		assertThat(keyRings.of(gm).keys()).containsExactly(Map.entry(GEMINI, KEY));
	}

	@Test
	void the_database_holds_no_readable_key() {
		keyRings.put(gm, GEMINI, KEY);

		var sealed = jdbc.sql("SELECT sealed FROM provider.api_key WHERE gm_id = :gm").param("gm", gm.value()).query(byte[].class).single();
		assertThat(new String(sealed, StandardCharsets.ISO_8859_1)).doesNotContain(KEY.value());
	}

	@Test
	void replacing_a_key_keeps_its_place() {
		keyRings.put(gm, OPENAI, KEY);
		keyRings.put(gm, GEMINI, KEY);
		keyRings.put(gm, OPENAI, OTHER);

		assertThat(keyRings.of(gm).keys()).containsExactly(Map.entry(OPENAI, OTHER), Map.entry(GEMINI, KEY));
	}

	@Test
	void keys_belong_to_one_game_master() {
		var somebodyElse = new GmId(UUID.randomUUID());
		keyRings.put(gm, GEMINI, KEY);
		keyRings.wish(gm, Map.of(PAINTING, GEMINI));

		keyRings.remove(somebodyElse, GEMINI);

		assertThat(keyRings.of(somebodyElse).keys()).isEmpty();
		assertThat(keyRings.of(somebodyElse).wishes()).isEmpty();
		assertThat(keyRings.of(gm).keys()).containsOnlyKeys(GEMINI);
		assertThat(keyRings.of(gm).wishes()).containsOnlyKeys(PAINTING);
	}

	@Test
	void a_key_that_cannot_be_opened_counts_as_missing() {
		new JdbcKeyRings(jdbc, SealTest.sealWith(7)).put(gm, GEMINI, KEY);
		keyRings.put(gm, OPENAI, OTHER);

		assertThat(keyRings.of(gm).keys()).containsExactly(Map.entry(OPENAI, OTHER));
	}

	@Test
	void a_key_that_cannot_be_opened_is_replaced_by_adding_it_again() {
		new JdbcKeyRings(jdbc, SealTest.sealWith(7)).put(gm, GEMINI, KEY);

		keyRings.put(gm, GEMINI, KEY);

		assertThat(keyRings.of(gm).keys()).containsExactly(Map.entry(GEMINI, KEY));
	}

	@Test
	void wishes_are_kept() {
		keyRings.put(gm, GEMINI, KEY);
		keyRings.put(gm, OPENAI, OTHER);
		keyRings.wish(gm, Map.of(PAINTING, GEMINI, WRITING, GEMINI));
		keyRings.wish(gm, Map.of(PAINTING, OPENAI, WRITING, GEMINI));

		assertThat(keyRings.of(gm).wishes()).containsOnly(Map.entry(PAINTING, OPENAI), Map.entry(WRITING, GEMINI));
	}

	@Test
	void a_key_that_comes_back_changes_nothing_until_it_is_chosen_again() {
		keyRings.put(gm, GEMINI, KEY);
		keyRings.put(gm, OPENAI, OTHER);
		keyRings.wish(gm, Map.of(PAINTING, GEMINI, WRITING, OPENAI));

		keyRings.remove(gm, GEMINI);
		keyRings.put(gm, GEMINI, KEY);

		assertThat(keyRings.of(gm).doing(PAINTING)).contains(OPENAI);
		assertThat(keyRings.of(gm).wishes()).containsOnly(Map.entry(WRITING, OPENAI));
	}

	@Test
	void nobody_is_wished_for_without_a_key() {
		keyRings.put(gm, GEMINI, KEY);

		keyRings.wish(gm, Map.of(PAINTING, OPENAI, WRITING, GEMINI));

		assertThat(keyRings.of(gm).wishes()).containsOnly(Map.entry(WRITING, GEMINI));
	}

	@Test
	void a_wish_made_while_its_key_is_removed_does_not_stay_behind() throws Exception {
		keyRings.put(gm, GEMINI, KEY);
		try (var tabs = Executors.newVirtualThreadPerTaskExecutor()) {
			var wish = transaction.execute(_ -> {
				keyRings.remove(gm, GEMINI);
				var wishing = tabs.submit(() -> keyRings.wish(gm, Map.of(PAINTING, GEMINI)));
				await().until(() -> wishing.isDone() || somebodyWaitsForALock());
				return wishing;
			});
			wish.get(10, TimeUnit.SECONDS);
		}

		assertThat(keyRings.of(gm).wishes()).isEmpty();
	}

	@Test
	void a_key_removed_while_it_is_wished_for_takes_the_wish_along() throws Exception {
		keyRings.put(gm, GEMINI, KEY);
		try (var tabs = Executors.newVirtualThreadPerTaskExecutor()) {
			var removal = transaction.execute(_ -> {
				keyRings.wish(gm, Map.of(PAINTING, GEMINI));
				var removing = tabs.submit(() -> keyRings.remove(gm, GEMINI));
				await().until(() -> removing.isDone() || somebodyWaitsForALock());
				return removing;
			});
			removal.get(10, TimeUnit.SECONDS);
		}

		assertThat(keyRings.of(gm).wishes()).isEmpty();
	}

	private boolean somebodyWaitsForALock() {
		return jdbc.sql("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'").query(Long.class).single() > 0;
	}
}
