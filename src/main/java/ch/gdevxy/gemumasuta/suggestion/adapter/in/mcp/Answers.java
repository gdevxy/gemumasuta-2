package ch.gdevxy.gemumasuta.suggestion.adapter.in.mcp;

import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import io.modelcontextprotocol.common.McpTransportContext;
import io.modelcontextprotocol.json.McpJsonDefaults;
import io.modelcontextprotocol.server.McpStatelessServerFeatures.SyncToolSpecification;
import io.modelcontextprotocol.spec.McpSchema.CallToolRequest;
import io.modelcontextprotocol.spec.McpSchema.CallToolResult;
import io.modelcontextprotocol.spec.McpSchema.Tool;
import io.modelcontextprotocol.spec.McpSchema.ToolAnnotations;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.BiFunction;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.util.json.schema.JsonSchemaGenerator;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;

/** Turns what a tool does into an answer: what went wrong in words that help, and nothing about our inside. */
@Slf4j
@Component
@RequiredArgsConstructor
class Answers {

	private static final Set<String> MOODS = Stream.of(Mood.values()).map(Mood::name).collect(Collectors.toUnmodifiableSet());

	private final JsonMapper json;
	private final Games games;

	/** @param input a record, from which the description of the input is made */
	<I> SyncToolSpecification reading(String name, String title, String description, Class<I> input, BiFunction<Caller, I, Object> use) {
		return tool(name, title, description, true, input, use);
	}

	/** @param input a record, from which the description of the input is made */
	<I> SyncToolSpecification suggesting(String name, String title, String description, Class<I> input, BiFunction<Caller, I, Object> use) {
		return tool(name, title, description, false, input, use);
	}

	private <I> SyncToolSpecification tool(String name, String title, String description, boolean onlyReads, Class<I> input,
			BiFunction<Caller, I, Object> use) {
		var tool = Tool.builder(name, McpJsonDefaults.getMapper(), shapeOf(input))
				.title(title).description(description)
				.annotations(ToolAnnotations.builder().title(title).readOnlyHint(onlyReads).destructiveHint(false).openWorldHint(false).build())
				.build();
		return SyncToolSpecification.builder().tool(tool)
				.callHandler((context, request) -> answer(name, context, request, input, use))
				.build();
	}

	private String shapeOf(Class<?> input) {
		var shape = json.readTree(JsonSchemaGenerator.generateForType(input));
		var known = games.moods();
		shape.findValues("enum").stream().map(ArrayNode.class::cast).filter(Answers::listsMoods)
				.forEach(moods -> moods.removeIf(mood -> !known.contains(mood.asString())));
		return json.writeValueAsString(shape);
	}

	private static boolean listsMoods(ArrayNode options) {
		return options.valueStream().map(JsonNode::asString).collect(Collectors.toSet()).equals(MOODS);
	}

	private <I> CallToolResult answer(String tool, McpTransportContext context, CallToolRequest request, Class<I> input,
			BiFunction<Caller, I, Object> use) {
		try {
			return said(json.writeValueAsString(use.apply(Caller.in(context), read(request, input))), false);
		} catch (InvalidInputException e) {
			return said(e.getMessage(), true);
		} catch (NotFoundException e) {
			return said(e.getMessage() + ". It may be gone, or the id is wrong. Look it up again with list_stories, read_story, search_books or list_waiting_suggestions", true);
		} catch (Exception e) {
			log.warn("The tool {} failed: {}", tool, e.getClass().getName());
			return said(Failures.SORRY, true);
		}
	}

	private <I> I read(CallToolRequest request, Class<I> input) {
		try {
			return json.convertValue(Objects.requireNonNullElse(request.arguments(), Map.of()), input);
		} catch (JacksonException e) {
			throw new InvalidInputException(("\"%s\" cannot be read. Send it in the form that the description of this tool shows, "
					+ "and every whole number without quotes and at most %d").formatted(where(e), Integer.MAX_VALUE));
		}
	}

	private static String where(JacksonException e) {
		var path = e.getPath().stream().map(step -> step.getPropertyName() == null ? String.valueOf(step.getIndex()) : step.getPropertyName())
				.collect(Collectors.joining("."));
		return path.isEmpty() ? "The input" : path;
	}

	private static CallToolResult said(String text, boolean isError) {
		return CallToolResult.builder().addTextContent(text).isError(isError).build();
	}
}
