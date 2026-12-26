package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import io.modelcontextprotocol.common.McpTransportContext;
import io.modelcontextprotocol.server.McpStatelessServerHandler;
import io.modelcontextprotocol.spec.McpError;
import io.modelcontextprotocol.spec.McpSchema;
import io.modelcontextprotocol.spec.McpSchema.ErrorCodes;
import io.modelcontextprotocol.spec.McpSchema.JSONRPCNotification;
import io.modelcontextprotocol.spec.McpSchema.JSONRPCRequest;
import io.modelcontextprotocol.spec.McpSchema.JSONRPCResponse;
import io.modelcontextprotocol.spec.McpSchema.JSONRPCResponse.JSONRPCError;
import io.modelcontextprotocol.spec.McpStatelessServerTransport;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.function.EntityResponse;
import org.springframework.web.servlet.function.ServerResponse;
import reactor.core.publisher.Mono;

/**
 * Stands between the library and the assistant when a call fails before or after a tool. The library would answer with
 * its exceptions, and log what the assistant sent. Here the assistant learns the code, and the log the kind of failure.
 */
@Slf4j
final class Failures {

	static final String SORRY = "Something went wrong in Gemumasuta. Try again later.";

	private Failures() {
	}

	static McpStatelessServerTransport keptInside(McpStatelessServerTransport transport) {
		return new DiscreetTransport(transport);
	}

	/** For what is refused before it is known to be a call. Assistants often try GET first, so its refusal is no failure. */
	static ServerResponse keptInside(ServerResponse response) {
		if (!response.statusCode().isError() || response.statusCode().isSameCodeAs(HttpStatus.METHOD_NOT_ALLOWED)) {
			return response;
		}
		if (response instanceof EntityResponse<?> answer && answer.entity() instanceof McpError failure) {
			var error = discreet(failure.getJsonRpcError());
			log.warn("An assistant's request was refused: status {}, code {}", response.statusCode().value(), error.code());
			return ServerResponse.status(response.statusCode()).contentType(MediaType.APPLICATION_JSON)
					.body(new Refusal(McpSchema.JSONRPC_VERSION, null, error));
		}
		log.warn("An assistant's request was refused: status {}", response.statusCode().value());
		return response;
	}

	private static String kind(Throwable failure) {
		return NestedExceptionUtils.getMostSpecificCause(failure).getClass().getName();
	}

	private static JSONRPCError discreet(JSONRPCError error) {
		return error.code() == ErrorCodes.INTERNAL_ERROR ? new JSONRPCError(ErrorCodes.INTERNAL_ERROR, SORRY, null) : error;
	}

	private static JSONRPCResponse discreet(JSONRPCResponse response) {
		if (response.error() == null) {
			return response;
		}
		log.warn("An assistant's request failed: code {}", response.error().code());
		return JSONRPCResponse.error(response.id(), discreet(response.error()));
	}

	/** @param id null, because the id of the call is not known */
	private record Refusal(String jsonrpc, Object id, JSONRPCError error) {
	}

	private record DiscreetTransport(McpStatelessServerTransport transport) implements McpStatelessServerTransport {

		@Override
		public void setMcpHandler(McpStatelessServerHandler handler) {
			transport.setMcpHandler(new DiscreetHandler(handler));
		}

		@Override
		public Mono<Void> closeGracefully() {
			return transport.closeGracefully();
		}

		@Override
		public List<String> protocolVersions() {
			return transport.protocolVersions();
		}
	}

	private record DiscreetHandler(McpStatelessServerHandler handler) implements McpStatelessServerHandler {

		@Override
		public Mono<JSONRPCResponse> handleRequest(McpTransportContext context, JSONRPCRequest request) {
			return Mono.defer(() -> handler.handleRequest(context, request))
					.map(Failures::discreet)
					.onErrorResume(failure -> {
						log.warn("An assistant's request failed: {}", kind(failure));
						return Mono.just(JSONRPCResponse.error(request.id(), new JSONRPCError(ErrorCodes.INTERNAL_ERROR, SORRY, null)));
					});
		}

		@Override
		public Mono<Void> handleNotification(McpTransportContext context, JSONRPCNotification notification) {
			return Mono.defer(() -> handler.handleNotification(context, notification))
					.doOnError(failure -> log.warn("An assistant's notification failed: {}", kind(failure)));
		}
	}
}
