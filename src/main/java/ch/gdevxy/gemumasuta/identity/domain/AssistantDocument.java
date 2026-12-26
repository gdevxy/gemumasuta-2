package ch.gdevxy.gemumasuta.identity.domain;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * What an assistant publishes about itself.
 *
 * @param address where the document is published, which is also what the assistant calls itself when it asks for access
 */
public record AssistantDocument(String address, String name, List<String> redirectUris) {

	private static final int LONGEST_NAME = 60;
	private static final int MOST_ADDRESSES = 10;

	public AssistantDocument(String address, @Nullable String name, @Nullable List<String> redirectUris) {
		if (redirectUris == null || redirectUris.isEmpty() || redirectUris.size() > MOST_ADDRESSES
				|| !redirectUris.stream().allMatch(uri -> AccessAddress.isAllowed(uri, address))) {
			throw new IllegalArgumentException("It sends access to an address that is not allowed");
		}
		this.address = address;
		this.name = readable(name);
		this.redirectUris = List.copyOf(redirectUris);
	}

	/** Game masters read the name before they allow anything, so it must not hide or reorder what stands around it. */
	private static String readable(@Nullable String name) {
		var visible = name == null ? "" : name.replaceAll("\\p{C}", "").strip();
		var shortened = visible.codePoints().limit(LONGEST_NAME).collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append).toString().strip();
		if (shortened.isEmpty()) {
			throw new IllegalArgumentException("It has no name");
		}
		return shortened;
	}
}
