package ch.gdevxy.gemumasuta.identity.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.domain.AssistantDocument;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

@IdentityTest
class KnownAssistantsTest {

	private static final String ADDRESS = "https://assistant.example/client.json";

	@Autowired
	AssistantRegistrations registrations;
	@Autowired
	JdbcClient jdbc;

	private final Clock clock = mock();
	private final List<String> read = new ArrayList<>();
	private Instant now;
	private String published;
	private KnownAssistants assistants;

	@BeforeEach
	void know_one_assistant() {
		jdbc.sql("DELETE FROM identity.assistant_registration WHERE client_id = :address").param("address", ADDRESS).update();
		read.clear();
		published = "First";
		now = Instant.parse("2027-01-01T00:00:00Z");
		when(clock.instant()).thenAnswer(_ -> now);
		assistants = new KnownAssistants(new KnownAssistantsSettings(Set.of(ADDRESS)), address -> {
			read.add(address);
			return Optional.ofNullable(published).map(name -> new AssistantDocument(address, name, List.of("https://assistant.example/callback")));
		}, registrations, clock);
	}

	@Test
	void an_assistant_that_is_not_listed_is_unknown_and_its_address_is_never_read() {
		assertThat(assistants.findByClientId("https://evil.example/client.json")).isNull();
		assertThat(assistants.stored("https://evil.example/client.json")).isNull();

		assertThat(read).isEmpty();
	}

	@Test
	void a_document_is_read_again_after_an_hour_and_the_assistant_stays_the_same() {
		var first = assistants.findByClientId(ADDRESS);
		published = "Second";
		now = now.plus(Duration.ofMinutes(59));
		assertThat(assistants.findByClientId(ADDRESS).getClientName()).isEqualTo("First");
		now = now.plus(Duration.ofMinutes(1));

		var second = assistants.findByClientId(ADDRESS);

		assertThat(second.getClientName()).isEqualTo("Second");
		assertThat(second.getId()).isEqualTo(first.getId());
		assertThat(read).hasSize(2);
	}

	@Test
	void the_last_copy_is_used_while_the_document_cannot_be_read() {
		assistants.findByClientId(ADDRESS);
		published = null;
		now = now.plus(Duration.ofHours(1));

		assertThat(assistants.findByClientId(ADDRESS)).isNotNull();
	}

	@Test
	void after_a_failure_the_document_is_left_alone_for_a_minute() {
		published = null;
		assertThat(assistants.findByClientId(ADDRESS)).isNull();
		published = "First";
		now = now.plus(Duration.ofSeconds(59));
		assertThat(assistants.findByClientId(ADDRESS)).isNull();
		now = now.plus(Duration.ofSeconds(1));

		assertThat(assistants.findByClientId(ADDRESS)).isNotNull();
		assertThat(read).hasSize(2);
	}

	@Test
	void a_renewal_never_reads_the_document() {
		assertThat(assistants.stored(ADDRESS)).isNull();
		assistants.findByClientId(ADDRESS);
		now = now.plus(Duration.ofDays(1));

		assertThat(assistants.stored(ADDRESS)).isNotNull();
		assertThat(read).hasSize(1);
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"http://assistant.example/client.json", "https://assistant.example", "https://assistant.example/", "https://user@assistant.example/client.json",
			"https://assistant.example/client.json?x=1", "https://assistant.example/client.json#x", "http://localhost/client.json", ""})
	void only_a_secure_address_of_a_document_can_be_listed(String address) {
		assertThatIllegalArgumentException().isThrownBy(() -> new KnownAssistantsSettings(Set.of(address)));
	}

	@Test
	void a_document_on_this_computer_can_be_listed_for_trying_things_out() {
		assertThatNoException().isThrownBy(() -> new KnownAssistantsSettings(Set.of("http://localhost:3199/assistant.json")));
	}
}
