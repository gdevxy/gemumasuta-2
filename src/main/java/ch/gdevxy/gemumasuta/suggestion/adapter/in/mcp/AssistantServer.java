package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import io.modelcontextprotocol.server.McpStatelessServerFeatures.SyncToolSpecification;
import io.modelcontextprotocol.server.transport.DefaultServerTransportSecurityValidator;
import io.modelcontextprotocol.spec.McpStatelessServerTransport;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.ai.mcp.customizer.McpServerCustomizer;
import org.springframework.ai.mcp.server.webmvc.transport.WebMvcStatelessServerTransport;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.web.servlet.function.RouterFunction;
import org.springframework.web.servlet.function.ServerResponse;

/** The tools listed here are all there are. Nothing is picked up automatically. */
@Configuration(proxyBeanMethods = false)
class AssistantServer {

	private static final String CLAUDE = "https://claude.ai";

	/** The host is not checked, because behind the Worker it is the backend's own. */
	@Bean
	McpServerCustomizer<WebMvcStatelessServerTransport.Builder> whoIsAsking(@Value("${gemumasuta.identity.public-address}") String publicAddress) {
		var knownPages = DefaultServerTransportSecurityValidator.builder().allowedOrigin(publicAddress).allowedOrigin(CLAUDE).build();
		return transport -> transport.securityValidator(knownPages).contextExtractor(request -> Caller.of(request).asContext());
	}

	/** What the server works with, so that its failures pass through {@link Failures}. */
	@Bean
	@Primary
	McpStatelessServerTransport discreetTransport(WebMvcStatelessServerTransport transport) {
		return Failures.keptInside(transport);
	}

	/** The name makes it take the place of the one from Spring AI. */
	@Bean
	RouterFunction<ServerResponse> webMvcStatelessServerRouterFunction(WebMvcStatelessServerTransport transport) {
		return transport.getRouterFunction().filter((request, next) -> Failures.keptInside(next.handle(request)));
	}

	@Bean
	List<SyncToolSpecification> assistantTools(ReadingTools reading, BookTools books, SuggestingTools suggesting) {
		return Stream.of(reading.all(), books.all(), suggesting.all()).flatMap(List::stream).toList();
	}
}
