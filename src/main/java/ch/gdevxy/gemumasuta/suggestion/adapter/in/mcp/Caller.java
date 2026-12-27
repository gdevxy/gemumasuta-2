package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import io.modelcontextprotocol.common.McpTransportContext;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.OAuth2AuthenticatedPrincipal;
import org.springframework.web.servlet.function.ServerRequest;

/**
 * Who is asking. It travels with the request, because a tool may run on another thread.
 *
 * @param assistant what the assistant calls itself
 * @param usualLanguage what the game master usually plays in, null when they never chose
 * @param books whether the game master lets it read their books
 */
record Caller(GmId gm, String assistant, Language usualLanguage, boolean books) {

	private static final String KEY = "caller";

	static Caller of(ServerRequest request) {
		if (request.principal().orElse(null) instanceof Authentication authentication
				&& authentication.getPrincipal() instanceof OAuth2AuthenticatedPrincipal principal) {
			return new Caller(new GmId(UUID.fromString(authentication.getName())), principal.getAttribute("assistant"), principal.getAttribute("language"),
					Boolean.TRUE.equals(principal.getAttribute("books")));
		}
		throw new IllegalStateException("An assistant came in without access");
	}

	static Caller in(McpTransportContext context) {
		if (context.get(KEY) instanceof Caller caller) {
			return caller;
		}
		throw new IllegalStateException("Nobody knows who is asking");
	}

	McpTransportContext asContext() {
		return McpTransportContext.create(Map.of(KEY, this));
	}
}
