package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.suggestion.domain.Delivery;
import ch.gdevxy.gemumasuta.suggestion.domain.Meant;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonInclude.Include;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import org.springframework.stereotype.Component;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;

/** Recognises what an assistant sends again because the answer got lost. */
@Component
class Fingerprints {

	private final JsonMapper json;

	Fingerprints(JsonMapper json) {
		this.json = json.rebuild().enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS)
				.addMixIn(Meant.class, WithoutMissingLanguage.class).addMixIn(NewScene.class, WithoutMissingAtmosphere.class).build();
	}

	String of(Meant meant, Delivery delivery) {
		return hash(new Arrived(meant, delivery));
	}

	String of(Parcel addition) {
		return hash(addition);
	}

	private String hash(Object what) {
		try {
			return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.writeValueAsBytes(what)));
		} catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	/** What arrived before suggestions had a language is still recognised. */
	private interface WithoutMissingLanguage {

		@JsonInclude(Include.NON_NULL)
		Language language();
	}

	/** What arrived before scenes had an atmosphere is still recognised. */
	private interface WithoutMissingAtmosphere {

		@JsonInclude(Include.NON_NULL)
		Atmosphere atmosphere();
	}

	/** What is handed in stays under the name it had when it was always a parcel, so that older ones are recognised. */
	private record Arrived(Meant meant, Delivery parcel) {
	}
}
