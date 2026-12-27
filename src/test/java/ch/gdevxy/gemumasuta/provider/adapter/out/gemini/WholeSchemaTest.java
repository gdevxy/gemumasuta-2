package ch.gdevxy.gemumasuta.provider.adapter.out.gemini;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

class WholeSchemaTest {

	private static final JsonMapper JSON = JsonMapper.shared();

	@Test
	void what_a_reference_points_to_stands_in_its_place() {
		assertThat(JSON.readTree(WholeSchema.of("""
				{"$defs": {"Ground": {"type": "string", "enum": ["WOOD"]}, "Room": {"type": "object", "properties": {"ground": {"$ref": "#/$defs/Ground"}}}},
				 "type": "object", "properties": {"ground": {"$ref": "#/$defs/Ground", "description": "Below"},
				  "rooms": {"type": "array", "items": {"$ref": "#/$defs/Room"}}}}""")))
				.isEqualTo(JSON.readTree("""
				{"type": "object", "properties": {"ground": {"type": "string", "enum": ["WOOD"], "description": "Below"},
				  "rooms": {"type": "array", "items": {"type": "object", "properties": {"ground": {"type": "string", "enum": ["WOOD"]}}}}}}"""));
	}

	@Test
	void a_schema_without_references_stays_as_it_is() {
		var plain = "{\"type\":\"object\",\"properties\":{\"say\":{\"type\":\"string\"}},\"required\":[\"say\"]}";

		assertThat(WholeSchema.of(plain)).isEqualTo(plain);
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"{\"$defs\": {\"A\": {\"items\": {\"$ref\": \"#/$defs/A\"}}}, \"items\": {\"$ref\": \"#/$defs/A\"}}",
			"{\"$defs\": {\"A\": {\"items\": {\"$ref\": \"#/$defs/B\"}}, \"B\": {\"items\": {\"$ref\": \"#/$defs/A\"}}}, \"items\": {\"$ref\": \"#/$defs/A\"}}",
			"{\"items\": {\"$ref\": \"#\"}}", "{\"items\": {\"$ref\": \"#/$defs/Missing\"}}", "{\"items\": {\"$ref\": \"https://example.org\"}}"})
	void a_shape_without_an_end_and_a_reference_to_nothing_are_refused(String schema) {
		assertThatIllegalArgumentException().isThrownBy(() -> WholeSchema.of(schema)).withMessageContaining("cannot be written out");
	}
}
