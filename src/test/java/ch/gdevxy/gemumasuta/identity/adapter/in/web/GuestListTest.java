package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;

class GuestListTest {

	private final GuestList guests = inviting(" Nova@Example.org", "", "kit@example.org");

	@Test
	void invited_people_come_in_however_they_write_their_address() {
		assertThatCode(() -> guests.check(someone(Map.of("email", "nova@example.org")))).doesNotThrowAnyException();
		assertThatCode(() -> guests.check(someone(Map.of("email", "KIT@example.org", "email_verified", true)))).doesNotThrowAnyException();
	}

	@Test
	void everyone_else_stays_out() {
		assertRefused(guests, Map.of("email", "eve@example.org"));
		assertRefused(guests, Map.of("email", ""));
		assertRefused(guests, Map.of());
		assertRefused(guests, Map.of("email", "nova@example.org", "email_verified", false));
		assertRefused(inviting(), Map.of("email", "nova@example.org"));
	}

	@Test
	void a_star_invites_everybody() {
		assertThatCode(() -> inviting("*").check(someone(Map.of()))).doesNotThrowAnyException();
	}

	private static void assertRefused(GuestList guests, Map<String, Object> attributes) {
		assertThatExceptionOfType(OAuth2AuthenticationException.class).isThrownBy(() -> guests.check(someone(attributes)))
				.matches(refusal -> refusal.getError().getErrorCode().equals(GuestList.NOT_INVITED));
	}

	private static GuestList inviting(String... emails) {
		var nobody = new IdentitySettings.Client("", "");
		return new GuestList(new IdentitySettings(nobody, nobody, "http://localhost", Set.of(emails)));
	}

	private static OAuth2User someone(Map<String, Object> attributes) {
		var all = new HashMap<>(attributes);
		all.put("sub", "1");
		return new DefaultOAuth2User(List.of(), all, "sub");
	}
}
