package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.shared.GmId;
import io.modelcontextprotocol.common.McpTransportContext;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import io.modelcontextprotocol.spec.McpSchema.TextContent;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(OutputCaptureExtension.class)
class AnswersTest {

	private static final String SORRY = "Something went wrong in Gemumasuta. Try again later.";

	private final Answers answers = new Answers(new JsonMapper());
	private final McpTransportContext signedIn = new Caller(new GmId(UUID.randomUUID()), "Claude", null, false).asContext();

	@Test
	void an_unexpected_failure_tells_nothing_about_the_inside(CapturedOutput log) {
		var tool = answers.reading("read", "Read", "Reads", Input.class, (_, _) -> {
			throw new IllegalStateException("The butler did it");
		});

		var answer = tool.callHandler().apply(signedIn, request(Map.of("squares", 1)));

		assertThat(answer.isError()).isTrue();
		assertThat(text(answer)).isEqualTo(SORRY);
		assertThat(log).contains("IllegalStateException").doesNotContain("butler");
	}

	@Test
	void nobody_is_answered_without_having_come_through_the_door() {
		var tool = answers.reading("read", "Read", "Reads", Input.class, (caller, _) -> caller.gm());

		var answer = tool.callHandler().apply(McpTransportContext.EMPTY, request(Map.of("squares", 1)));

		assertThat(answer.isError()).isTrue();
		assertThat(text(answer)).isEqualTo(SORRY);
	}

	@Test
	void input_that_cannot_be_read_is_explained_without_our_code() {
		var tool = answers.reading("read", "Read", "Reads", Input.class, (_, input) -> input);

		var answer = tool.callHandler().apply(signedIn, request(Map.of("squares", 99_999_999_999L)));

		assertThat(answer.isError()).isTrue();
		assertThat(text(answer)).contains("\"squares\"", "whole number").doesNotContain("gemumasuta.suggestion", "Integer");
	}

	private static CallToolRequest request(Map<String, Object> arguments) {
		return CallToolRequest.builder("read").arguments(arguments).build();
	}

	private static String text(CallToolResult answer) {
		return ((TextContent) answer.content().getFirst()).text();
	}

	private record Input(Integer squares) {
	}
}
