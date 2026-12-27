package ch.gdevxy.gemumasuta.assistant.adapter.out.writer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import ch.gdevxy.gemumasuta.assistant.application.AssistantSettings;
import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers;
import ch.gdevxy.gemumasuta.provider.AiAccess;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.provider.adapter.out.gemini.LocalGemini;
import ch.gdevxy.gemumasuta.provider.adapter.out.openai.LocalOpenAi;
import ch.gdevxy.gemumasuta.provider.application.ClientFactory;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.script.Ground;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.PieceKind;
import ch.gdevxy.gemumasuta.shared.GmId;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.ai.converter.BeanOutputConverter;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Reads the schemas from the requests that the real clients send. */
class AnswerSchemaTest {

	private static final GmId GM = new GmId(UUID.randomUUID());
	private static final JsonMapper JSON = JsonMapper.shared();

	private final BlockingQueue<JsonNode> requests = new LinkedBlockingQueue<>();
	private HttpServer provider;

	static Stream<Class<?>> answers() {
		return Arrays.stream(Answers.class.getDeclaredClasses()).filter(Class::isRecord);
	}

	@BeforeEach
	void a_provider_that_answers_nothing_usable() throws IOException {
		provider = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
		provider.createContext("/", exchange -> {
			requests.add(JSON.readTree(exchange.getRequestBody().readAllBytes()));
			exchange.sendResponseHeaders(400, -1);
			exchange.close();
		});
		provider.start();
	}

	@AfterEach
	void stop() {
		provider.stop(0);
	}

	@ParameterizedTest
	@MethodSource("answers")
	void open_ai_accepts_the_schema_of_every_answer(Class<?> answer) {
		var format = sent(LocalOpenAi.at(address(), "a-text-model", "an-image-model"), answer).path("response_format").path("json_schema");

		assertThat(format.path("strict").asBoolean()).isTrue();
		assertThat(StrictRules.brokenBy(format.path("schema"))).isEmpty();
	}

	@ParameterizedTest
	@MethodSource("answers")
	void gemini_learns_the_whole_shape_of_every_answer(Class<?> answer) {
		var described = JSON.readTree(new BeanOutputConverter<>(answer).getJsonSchema());

		assertSameShape(described, described, sentToGemini(answer), answer.getSimpleName());
	}

	@Test
	void gemini_learns_which_grounds_and_moods_are_allowed() {
		var scene = sentToGemini(Answers.Scene.class).path("properties");
		var map = scene.at("/fight/items/properties/map/properties");

		assertThat(allowed(scene.path("mood"))).containsExactly(names(Mood.values()));
		assertThat(allowed(map.path("ground"))).containsExactly(names(Ground.values()));
		assertThat(allowed(map.at("/rooms/items/properties/ground"))).containsExactly(names(Ground.values()));
		assertThat(allowed(map.at("/pieces/items/properties/kind"))).containsExactly(names(PieceKind.values()));
	}

	private JsonNode sentToGemini(Class<?> answer) {
		return sent(LocalGemini.at(address(), "a-text-model", "an-image-model"), answer).path("generationConfig").path("responseJsonSchema");
	}

	private static void assertSameShape(JsonNode root, JsonNode described, JsonNode sent, String at) {
		var whole = described.has("$ref") ? root.at(described.path("$ref").asString().substring(1)) : described;
		for (var keyword : List.of("type", "enum", "required")) {
			assertThat(sent.path(keyword)).as(at + " " + keyword).isEqualTo(whole.path(keyword));
		}
		assertThat(sent.path("properties").propertyNames()).as(at).containsExactlyInAnyOrderElementsOf(whole.path("properties").propertyNames());
		whole.path("properties").properties()
				.forEach(field -> assertSameShape(root, field.getValue(), sent.path("properties").path(field.getKey()), at + "/" + field.getKey()));
		if (whole.has("items")) {
			assertSameShape(root, whole.path("items"), sent.path("items"), at + "[]");
		}
	}

	private static List<String> allowed(JsonNode field) {
		return field.path("enum").valueStream().map(JsonNode::asString).toList();
	}

	private static String[] names(Enum<?>... values) {
		return Stream.of(values).map(Enum::name).toArray(String[]::new);
	}

	private JsonNode sent(ClientFactory factory, Class<?> answer) {
		AiAccess access = mock();
		when(access.open(GM, Job.WRITING)).thenReturn(Optional.of(factory.open(ApiKey.typed("not-a-real-key-00004f2a"))));
		var enough = Duration.ofSeconds(20);
		try (var writer = new ClientWriters(access, new AssistantSettings(1, enough, enough, enough, 1)).of(GM).orElseThrow()) {
			var failure = catchThrowable(() -> writer.write(new Assignment<>(answer, Effort.QUICK, 4_000, "Be brief", "Say something")));
			assertThat(failure).isInstanceOf(WriterUnavailableException.class);
		}
		assertThat(requests).hasSize(1);
		return requests.remove();
	}

	private String address() {
		return "http://127.0.0.1:" + provider.getAddress().getPort();
	}

	/** What OpenAI's guide on structured outputs asked for on 2026-12-27, under "Supported schemas". */
	private static final class StrictRules {

		private static final Set<String> KEYWORDS = Set.of("type", "properties", "required", "additionalProperties", "items", "enum", "const", "anyOf",
				"$ref", "$defs", "description", "minLength", "maxLength", "pattern", "format", "multipleOf", "minimum", "maximum", "exclusiveMinimum",
				"exclusiveMaximum", "minItems", "maxItems");
		private static final Set<String> TYPES = Set.of("string", "number", "boolean", "integer", "object", "array", "null");
		private static final Set<String> FORMATS = Set.of("date-time", "time", "date", "duration", "email", "hostname", "ipv4", "ipv6", "uuid");
		private static final int DEEPEST = 10;
		private static final int MOST_PROPERTIES = 5_000;
		private static final int MOST_ENUM_VALUES = 1_000;
		private static final int LONGEST_NAMES = 120_000;

		private final JsonNode root;
		private final List<String> broken = new ArrayList<>();
		private int properties;
		private int enumValues;
		private int lengthOfNames;

		private StrictRules(JsonNode root) {
			this.root = root;
		}

		static List<String> brokenBy(JsonNode schema) {
			var rules = new StrictRules(schema);
			rules.require(schema.path("type").asString("").equals("object"), "the root is no object");
			rules.check(schema, "", 1);
			rules.require(rules.properties <= MOST_PROPERTIES, "too many properties");
			rules.require(rules.enumValues <= MOST_ENUM_VALUES, "too many enum values");
			rules.require(rules.lengthOfNames <= LONGEST_NAMES, "names too long");
			return rules.broken;
		}

		private void check(JsonNode schema, String at, int depth) {
			require(depth <= DEEPEST, at + " is too deep");
			if (depth > DEEPEST) {
				return;
			}
			schema.propertyNames().forEach(keyword -> require(KEYWORDS.contains(keyword), at + " uses " + keyword));
			require(schema.has("type") || schema.has("$ref") || schema.has("anyOf"), at + " has no type");
			if (schema.has("type")) {
				require(TYPES.contains(schema.path("type").asString("")), at + " is of an unknown type");
			}
			if (schema.has("format")) {
				require("string".equals(schema.path("type").asString("")) && FORMATS.contains(schema.path("format").asString("")),
						at + " has the format " + schema.path("format"));
			}
			schema.path("enum").forEach(value -> {
				enumValues++;
				lengthOfNames += value.asString("").length();
			});
			if (schema.path("type").asString("").equals("object")) {
				checkObject(schema, at, depth);
			}
			schema.path("anyOf").forEach(choice -> check(choice, at + "/anyOf", depth));
			if (schema.has("items")) {
				check(schema.path("items"), at + "[]", depth + 1);
			}
			if (schema.has("$ref")) {
				var definition = root.at(schema.path("$ref").asString("").substring(1));
				require(!definition.isMissingNode(), at + " points nowhere");
				check(definition, at, depth);
			}
		}

		private void checkObject(JsonNode schema, String at, int depth) {
			var names = List.copyOf(schema.path("properties").propertyNames());
			var required = schema.path("required").valueStream().map(JsonNode::asString).toList();
			require(required.size() == names.size() && Set.copyOf(required).equals(Set.copyOf(names)), at + " does not require every property");
			require(schema.path("additionalProperties").isBoolean() && !schema.path("additionalProperties").asBoolean(), at + " allows more properties");
			properties += names.size();
			for (var name : names) {
				lengthOfNames += name.length();
				check(schema.path("properties").path(name), at + "/" + name, depth + 1);
			}
		}

		private void require(boolean kept, String rule) {
			if (!kept) {
				broken.add(rule);
			}
		}
	}
}
