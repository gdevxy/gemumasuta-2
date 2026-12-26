package ch.gdevxy.gemumasuta.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class AssistantDocumentTest {

	private static final String ADDRESS = "https://claude.ai/oauth/client";
	private static final String LOCAL = "http://localhost/callback";

	@ParameterizedTest
	@ValueSource(strings = {"https://claude.ai/api/mcp/auth_callback", "http://localhost:3118/callback", "http://127.0.0.1/callback"})
	void access_may_be_sent_to(String redirectUri) {
		assertThat(new AssistantDocument(ADDRESS, "Claude", List.of(redirectUri)).redirectUris()).containsExactly(redirectUri);
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"https://evil.example/cb", "https://claude.ai.evil.example/cb", "http://claude.ai/cb", "https://claude.ai:8443/cb", "https://user@claude.ai/cb",
			"https://localhost/cb", "http://localhost@evil.example/cb", "claude://callback", "http://localhost/cb#x", "http://localhost/cb?next=x",
			"http://localhost.evil.example/cb", "http://user@localhost/cb", "//localhost/cb", "http://localhost/ü", ""})
	void access_is_never_sent_to(String redirectUri) {
		assertThatIllegalArgumentException().isThrownBy(() -> new AssistantDocument(ADDRESS, "Claude", List.of(LOCAL, redirectUri)));
	}

	@Test
	void a_document_says_where_access_goes() {
		assertThatIllegalArgumentException().isThrownBy(() -> new AssistantDocument(ADDRESS, "Claude", null));
		assertThatIllegalArgumentException().isThrownBy(() -> new AssistantDocument(ADDRESS, "Claude", List.of()));
		assertThatIllegalArgumentException().isThrownBy(() -> new AssistantDocument(ADDRESS, "Claude", Collections.nCopies(11, LOCAL)));
	}

	@Test
	void the_name_is_kept_short_and_readable() {
		assertThat(named("  Claude\u0000\u202e\n ")).isEqualTo("Claude");
		assertThat(named("x".repeat(200))).isEqualTo("x".repeat(60));
		assertThatIllegalArgumentException().isThrownBy(() -> named("  "));
		assertThatIllegalArgumentException().isThrownBy(() -> named(null));
	}

	private static String named(String name) {
		return new AssistantDocument(ADDRESS, name, List.of(LOCAL)).name();
	}
}
