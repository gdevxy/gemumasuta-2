package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import ch.gdevxy.gemumasuta.shared.GmId;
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
 */
record Caller(GmId gm, String assistant) {

	private static final String KEY = "caller";

	static Caller of(ServerRequest request) {
		if (request.principal().orElse(null) instanceof Authentication authentication
				&& authentication.getPrincipal() instanceof OAuth2AuthenticatedPrincipal principal) {
			return new Caller(new GmId(UUID.fromString(authentication.getName())), principal.getAttribute("assistant"));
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
