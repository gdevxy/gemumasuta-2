package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import ch.gdevxy.gemumasuta.suggestion.domain.Meant;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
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
		this.json = json.rebuild().enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS).build();
	}

	String of(Meant meant, Parcel parcel) {
		return hash(new Arrived(meant, parcel));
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

	private record Arrived(Meant meant, Parcel parcel) {
	}
}
