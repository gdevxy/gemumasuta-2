package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.IdentityTest;
import ch.gdevxy.gemumasuta.identity.domain.ProviderPictures;
import com.jayway.jsonpath.JsonPath;
import jakarta.servlet.http.Cookie;
import java.io.IOException;
import java.net.URI;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@IdentityTest
class ProviderPictureTest {

	private static final byte[] FACE = {1, 2, 3};
	private static final byte[] NEW_FACE = {4, 5, 6};

	@Autowired
	MockMvc http;
	@Autowired
	JdbcClient jdbc;
	@MockitoSpyBean
	SignInProviders providers;
	@MockitoBean
	ProviderPictures pictures;

	private final String subject = UUID.randomUUID().toString();
	private PretendProvider github;
	private PretendProvider discord;

	@BeforeEach
	void nova_has_a_picture_at_github() throws IOException {
		github = standingInFor("github");
		discord = standingInFor("discord");
		github.knows("nova", githubUser(subject, true));
		discord.knows("nova", "{\"id\": \"%s\", \"username\": \"nova\", \"avatar\": \"1f2e\"}".formatted(subject));
		when(pictures.read(any())).thenReturn(Optional.of(FACE));
	}

	private PretendProvider standingInFor(String name) throws IOException {
		var provider = new PretendProvider();
		doReturn(provider.insteadOf(providers.findByRegistrationId(name))).when(providers).findByRegistrationId(name);
		return provider;
	}

	@AfterEach
	void close() {
		github.close();
		discord.close();
	}

	@Test
	void the_picture_is_offered_and_never_put_on_by_itself() throws Exception {
		var nova = signInWith("github");

		show(nova, pictureFrom(nova, 0)).andExpect(status().isOk()).andExpect(content().bytes(FACE)).andExpect(content().contentType(MediaType.IMAGE_JPEG))
				.andExpect(header().string("Cache-Control", containsString("private"))).andExpect(header().string("X-Content-Type-Options", "nosniff"));
		me(nova).andExpect(jsonPath("$.picture").isEmpty());
	}

	@Test
	void a_chosen_picture_stays_until_something_else_is_chosen() throws Exception {
		var nova = signInWith("github");
		var id = pictureFrom(nova, 0);

		change(nova, "\"picture\": \"github\"").andExpect(status().isOk())
				.andExpect(jsonPath("$.picture.provider").value("github")).andExpect(jsonPath("$.picture.id").value(id));
		change(nova, "\"vignette\": \"TAVERN\"").andExpect(jsonPath("$.picture.id").value(id));
		change(nova, "\"picture\": null").andExpect(jsonPath("$.picture.id").value(id));
		me(signInWith("github")).andExpect(jsonPath("$.picture.id").value(id));

		change(nova, "\"picture\": \"\"").andExpect(jsonPath("$.picture").isEmpty());
		me(nova).andExpect(jsonPath("$.picture").isEmpty());
	}

	@Test
	void a_picture_nobody_has_cannot_be_chosen() throws Exception {
		var nova = signInWith("github");

		change(nova, "\"picture\": \"google\"").andExpect(status().isUnprocessableContent());

		me(nova).andExpect(jsonPath("$.picture").isEmpty());
	}

	@Test
	void a_new_picture_there_is_the_new_one_here() throws Exception {
		var nova = signInWith("github");
		change(nova, "\"picture\": \"github\"");
		var before = pictureFrom(nova, 0);
		when(pictures.read(any())).thenReturn(Optional.of(NEW_FACE));

		signInWith("github");

		var now = pictureFrom(nova, 0);
		assertThat(now).isNotEqualTo(before);
		me(nova).andExpect(jsonPath("$.picture.id").value(now));
		show(nova, now).andExpect(content().bytes(NEW_FACE));
		show(nova, before).andExpect(status().isNotFound());
	}

	@Test
	void a_picture_taken_away_there_goes_here_too() throws Exception {
		var nova = signInWith("github");
		change(nova, "\"picture\": \"github\"");
		github.knows("nova", githubUser(subject, false));

		signInWith("github");

		assertThat(pictureFrom(nova, 0)).isNull();
		me(nova).andExpect(jsonPath("$.picture").isEmpty());
	}

	@Test
	void a_provider_that_does_not_deliver_changes_nothing_and_keeps_nobody_out() throws Exception {
		var nova = signInWith("github");
		change(nova, "\"picture\": \"github\"");
		when(pictures.read(any())).thenReturn(Optional.empty());
		me(signInWith("github")).andExpect(jsonPath("$.picture.provider").value("github"));
		when(pictures.read(any())).thenThrow(new IllegalStateException("Something nobody thought of"));

		me(signInWith("github")).andExpect(jsonPath("$.picture.provider").value("github"));
	}

	@Test
	void nobody_sees_the_picture_of_somebody_else() throws Exception {
		var id = pictureFrom(signInWith("github"), 0);
		github.knows("nova", githubUser(UUID.randomUUID().toString(), true));
		var other = signInWith("github");

		show(other, id).andExpect(status().isNotFound());
		http.perform(get("/api/me/pictures/" + id)).andExpect(status().isUnauthorized());
	}

	@Test
	void a_way_that_is_connected_brings_its_picture_and_takes_it_along_when_it_is_removed() throws Exception {
		var nova = signInWith("github");
		when(pictures.read(URI.create("https://cdn.discordapp.com/avatars/%s/1f2e.png?size=512".formatted(subject)))).thenReturn(Optional.of(NEW_FACE));
		http.perform(written(post("/api/me/sign-ins/discord"), nova)).andExpect(status().isNoContent());
		comeBack("discord", nova, "?connect").andExpect(redirectedUrl("/profile?connected=discord"));
		var id = pictureFrom(nova, 1);
		show(nova, id).andExpect(content().bytes(NEW_FACE));
		change(nova, "\"picture\": \"discord\"").andExpect(jsonPath("$.picture.id").value(id));

		http.perform(written(delete("/api/me/sign-ins/discord"), nova)).andExpect(status().isNoContent());

		me(nova).andExpect(jsonPath("$.picture").isEmpty());
		show(nova, id).andExpect(status().isNotFound());
		assertThat(stored(id)).isZero();
		assertThat(pictureFrom(nova, 0)).isNotNull();
	}

	@Test
	void a_deleted_account_leaves_no_picture() throws Exception {
		var nova = signInWith("github");
		var id = pictureFrom(nova, 0);
		change(nova, "\"picture\": \"github\"");

		http.perform(written(delete("/api/me"), nova)).andExpect(status().isNoContent());

		assertThat(stored(id)).isZero();
	}

	private int stored(String picture) {
		return jdbc.sql("SELECT count(*) FROM identity.sign_in_picture WHERE id = :id").param("id", UUID.fromString(picture)).query(Integer.class).single();
	}

	private static String githubUser(String id, boolean withPicture) {
		return "{\"id\": \"%s\", \"login\": \"nova\", \"avatar_url\": %s}".formatted(id, withPicture ? "\"https://avatars.githubusercontent.com/u/1?v=4\"" : "null");
	}

	private Cookie signInWith(String provider) throws Exception {
		return comeBack(provider, null, "").andExpect(redirectedUrl("/")).andReturn().getResponse().getCookie("SESSION");
	}

	private ResultActions comeBack(String provider, Cookie session, String how) throws Exception {
		var leaving = get("/oauth2/authorization/" + provider + how);
		var begun = http.perform(session == null ? leaving : leaving.cookie(session)).andReturn().getResponse();
		var visitor = session == null ? begun.getCookie("SESSION") : session;
		return http.perform(get(SignInProviders.CALLBACK_PATH + provider).param("code", "nova")
				.param("state", AssistantFlow.parameter(begun.getRedirectedUrl(), "state")).cookie(visitor));
	}

	private String pictureFrom(Cookie session, int way) throws Exception {
		var ways = http.perform(get("/api/me/sign-ins").cookie(session)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		return JsonPath.read(ways, "$[%d].picture".formatted(way));
	}

	private ResultActions show(Cookie session, String id) throws Exception {
		return http.perform(get("/api/me/pictures/" + id).cookie(session));
	}

	private ResultActions me(Cookie session) throws Exception {
		return http.perform(get("/api/me").cookie(session)).andExpect(status().isOk());
	}

	private ResultActions change(Cookie session, String wish) throws Exception {
		return http.perform(written(put("/api/me"), session).contentType(MediaType.APPLICATION_JSON).content("{\"name\": \"Nova\", %s}".formatted(wish)));
	}

	private static MockHttpServletRequestBuilder written(MockHttpServletRequestBuilder request, Cookie session) {
		return request.cookie(session, new Cookie("XSRF-TOKEN", "token")).header("X-XSRF-TOKEN", "token");
	}
}
