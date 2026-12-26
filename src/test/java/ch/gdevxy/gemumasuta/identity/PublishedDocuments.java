package ch.gdevxy.gemumasuta.identity;

import ch.gdevxy.gemumasuta.identity.domain.AccessAddress;
import ch.gdevxy.gemumasuta.identity.domain.AssistantDocument;
import ch.gdevxy.gemumasuta.identity.domain.AssistantDocuments;
import java.util.List;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** What the assistants really publish, without asking them. */
@TestConfiguration(proxyBeanMethods = false)
public class PublishedDocuments {

	private static final List<AssistantDocument> ALL = List.of(
			new AssistantDocument("https://claude.ai/oauth/mcp-oauth-client-metadata", "Claude", List.of("https://claude.ai/api/mcp/auth_callback")),
			new AssistantDocument("https://claude.ai/oauth/claude-code-client-metadata", "Claude Code",
					List.of("http://localhost/callback", "http://127.0.0.1/callback")),
			new AssistantDocument("https://chatgpt.com/oauth/client.json", "ChatGPT", List.of("https://chatgpt.com/connector_platform_oauth_redirect")));

	@Bean
	@Primary
	AssistantDocuments publishedDocuments() {
		return address -> ALL.stream().filter(document -> document.address().equals(address)).findFirst();
	}

	public static AssistantDocument at(String redirectUri) {
		return ALL.stream().filter(document -> AccessAddress.isPublished(redirectUri, document.redirectUris())).findFirst().orElseThrow();
	}
}
