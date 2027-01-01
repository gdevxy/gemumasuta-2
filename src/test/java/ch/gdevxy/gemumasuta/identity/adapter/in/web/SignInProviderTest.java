package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;

class SignInProviderTest {

	@ParameterizedTest
	@CsvSource({
			"https://lh3.googleusercontent.com/a/nova=s96-c, https://lh3.googleusercontent.com/a/nova=s384-c",
			"https://lh3.googleusercontent.com/a/nova, https://lh3.googleusercontent.com/a/nova",
			"https://lh3.googleusercontent.com/a/nova=s96-c-k, https://lh3.googleusercontent.com/a/nova=s96-c-k"})
	void google_is_asked_for_a_picture_that_is_sharp_at_every_size_it_is_shown(String told, String asked) {
		assertThat(SignInProvider.GOOGLE.pictureOf(user(Map.of("picture", told)))).contains(URI.create(asked));
	}

	@ParameterizedTest
	@CsvSource({
			"https://avatars.githubusercontent.com/u/1?v=4, https://avatars.githubusercontent.com/u/1?v=4&s=384",
			"https://avatars.githubusercontent.com/u/1, https://avatars.githubusercontent.com/u/1?s=384"})
	void github_is_asked_for_the_same_size(String told, String asked) {
		assertThat(SignInProvider.GITHUB.pictureOf(user(Map.of("avatar_url", told)))).contains(URI.create(asked));
	}

	@Test
	void discord_tells_only_the_parts_of_the_address() {
		assertThat(SignInProvider.DISCORD.pictureOf(user(Map.of("avatar", "a_1f2e")))).contains(URI.create("https://cdn.discordapp.com/avatars/42/a_1f2e.png?size=512"));
	}

	@ParameterizedTest
	@EnumSource(SignInProvider.class)
	void whoever_has_no_picture_there_has_none_here(SignInProvider provider) {
		var nothing = new HashMap<String, Object>();
		for (var name : List.of("picture", "avatar_url", "avatar")) {
			nothing.put(name, null);
		}

		assertThat(provider.pictureOf(user(Map.of()))).isEmpty();
		assertThat(provider.pictureOf(user(nothing))).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(strings = {"no address", "https://[", " "})
	void what_is_no_address_is_no_picture(String told) {
		assertThat(SignInProvider.GOOGLE.pictureOf(user(Map.of("picture", told)))).isEmpty();
	}

	private static OAuth2User user(Map<String, Object> attributes) {
		var all = new HashMap<>(attributes);
		all.put("id", "42");
		return new DefaultOAuth2User(List.of(), all, "id");
	}
}
