package ch.gdevxy.gemumasuta.provider.adapter.out.openai;

import java.util.Set;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** OpenAI refuses a whole request for one keyword or format that its guide on structured outputs does not list. */
final class StrictSchema {

	private static final JsonMapper JSON = JsonMapper.shared();
	private static final Set<String> FORMATS = Set.of("date-time", "time", "date", "duration", "email", "hostname", "ipv4", "ipv6", "uuid");

	private StrictSchema() {
	}

	/** Leaves out the version of the schema language, and formats such as "int32". Neither changes the shape of the answer. */
	static String of(String schema) {
		var root = JSON.readTree(schema);
		if (root instanceof ObjectNode object) {
			object.remove("$schema");
		}
		removeUnknownFormats(root);
		return JSON.writeValueAsString(root);
	}

	private static void removeUnknownFormats(JsonNode node) {
		if (node instanceof ObjectNode object && object.path("format").isString() && !FORMATS.contains(object.path("format").asString())) {
			object.remove("format");
		}
		node.forEach(StrictSchema::removeUnknownFormats);
	}
}
