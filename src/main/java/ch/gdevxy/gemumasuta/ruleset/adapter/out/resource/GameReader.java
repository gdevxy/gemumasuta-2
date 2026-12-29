package ch.gdevxy.gemumasuta.ruleset.adapter.out.resource;

import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import ch.gdevxy.gemumasuta.ruleset.domain.GameCheck;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import java.io.IOException;
import java.lang.reflect.Executable;
import org.jspecify.annotations.Nullable;
import org.springframework.core.io.Resource;
import tools.jackson.core.JacksonException;
import tools.jackson.core.StreamReadFeature;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.MapperFeature;
import tools.jackson.databind.cfg.MapperConfig;
import tools.jackson.databind.introspect.Annotated;
import tools.jackson.databind.introspect.AnnotatedParameter;
import tools.jackson.databind.introspect.JacksonAnnotationIntrospector;
import tools.jackson.dataformat.yaml.YAMLMapper;

/** Reads the file of one game and accepts nothing it does not understand. */
final class GameReader {

	private final YAMLMapper yaml = YAMLMapper.builder()
			.enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
			.enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES,
					DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
			.disable(MapperFeature.ALLOW_COERCION_OF_SCALARS)
			.annotationIntrospector(new RequiredUnlessNullable())
			.build();

	Game read(Resource file, String name) {
		try (var content = file.getInputStream()) {
			var game = yaml.readValue(content, GameFile.class).toGame();
			var flaws = GameCheck.flawsOf(game);
			if (!flaws.isEmpty()) {
				throw broken(name, String.join("; ", flaws), null);
			}
			return game;
		} catch (JacksonException e) {
			throw broken(name, e.getMessage(), e);
		} catch (IllegalArgumentException e) {
			throw broken(name, e.getMessage(), e);
		} catch (IOException e) {
			throw new IllegalStateException("Cannot read " + name, e);
		}
	}

	static IllegalStateException broken(String file, String problem, @Nullable Exception cause) {
		return new IllegalStateException(file + " is broken: " + problem, cause);
	}

	private static final class RequiredUnlessNullable extends JacksonAnnotationIntrospector {

		@Override
		public JsonSetter.Value findSetterInfo(MapperConfig<?> config, Annotated property) {
			return JsonSetter.Value.forValueNulls(isNullable(property) ? Nulls.SET : Nulls.FAIL, Nulls.FAIL);
		}

		private static boolean isNullable(Annotated property) {
			return property instanceof AnnotatedParameter parameter && parameter.getOwner().getAnnotated() instanceof Executable creator
					&& creator.getAnnotatedParameterTypes()[parameter.getIndex()].isAnnotationPresent(Nullable.class);
		}
	}
}
