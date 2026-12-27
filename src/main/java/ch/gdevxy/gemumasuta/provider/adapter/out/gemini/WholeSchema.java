package ch.gdevxy.gemumasuta.provider.adapter.out.gemini;

import java.util.HashSet;
import java.util.Set;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.MissingNode;
import tools.jackson.databind.node.ObjectNode;

/** Google's library knows no references: it leaves out what they point to, such as a list of allowed values. */
final class WholeSchema {

	private static final JsonMapper JSON = JsonMapper.shared();
	private static final String REFERENCE = "$ref";
	private static final String DEFINITIONS = "$defs";

	private final JsonNode root;

	private WholeSchema(JsonNode root) {
		this.root = root;
	}

	/** Puts what every reference points to in its place. A shape that contains itself has no end, and is refused. */
	static String of(String schema) {
		var root = JSON.readTree(schema);
		return JSON.writeValueAsString(new WholeSchema(root).written(root, Set.of()));
	}

	private JsonNode written(JsonNode node, Set<String> inside) {
		if (node.path(REFERENCE).isString()) {
			return resolved((ObjectNode) node, inside);
		}
		if (node instanceof ObjectNode object) {
			var whole = JSON.createObjectNode();
			object.properties().stream().filter(entry -> !entry.getKey().equals(DEFINITIONS))
					.forEach(entry -> whole.set(entry.getKey(), written(entry.getValue(), inside)));
			return whole;
		}
		if (node.isArray()) {
			var whole = JSON.createArrayNode();
			node.forEach(item -> whole.add(written(item, inside)));
			return whole;
		}
		return node;
	}

	/** What stands beside a reference, such as a description, belongs to this place alone. */
	private JsonNode resolved(ObjectNode node, Set<String> inside) {
		var reference = node.path(REFERENCE).asString();
		var target = reference.startsWith("#") ? root.at(reference.substring(1)) : MissingNode.getInstance();
		if (!target.isObject() || inside.contains(reference)) {
			throw new IllegalArgumentException("The schema cannot be written out at " + reference);
		}
		var deeper = new HashSet<>(inside);
		deeper.add(reference);
		var whole = (ObjectNode) written(target, deeper);
		var beside = node.deepCopy();
		beside.remove(REFERENCE);
		whole.setAll((ObjectNode) written(beside, inside));
		return whole;
	}
}
