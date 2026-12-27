package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.PublishedDocuments;
import ch.gdevxy.gemumasuta.shared.GmId;
import com.jayway.jsonpath.JsonPath;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.util.UriComponentsBuilder;

/** Walks the way an assistant takes to get access to a game master's stories. */
public class AssistantFlow {

	public static final String CLAUDE = "https://claude.ai/api/mcp/auth_callback";
	public static final String CHATGPT = "https://chatgpt.com/connector_platform_oauth_redirect";
	static final String STATE_OF_THE_ASSISTANT = "state of the assistant";
	static final String VERIFIER = "a-verifier-that-is-long-enough-to-be-allowed-0123456789";

	private final MockMvc http;

	public AssistantFlow(MockMvc http) {
		this.http = http;
	}

	public record Tokens(String access, String refresh) {
	}

	/** @return what the assistant calls itself that receives access at this address */
	public static String clientOf(String redirectUri) {
		return PublishedDocuments.at(redirectUri).address();
	}

	/** @return the state of the waiting question */
	public String askFor(String clientId, String redirectUri, GmId gm) throws Exception {
		var location = http.perform(question(clientId, redirectUri).with(user(gm.value().toString())))
				.andExpect(status().isFound())
				.andReturn().getResponse().getRedirectedUrl();
		return parameter(location, "state");
	}

	public Tokens allow(String clientId, String state, GmId gm) throws Exception {
		return allow(clientId, state, gm, new LinkedMultiValueMap<>());
	}

	Tokens allow(String clientId, String state, GmId gm, MultiValueMap<String, String> more) throws Exception {
		var location = answer(clientId, state, gm, more);
		var redirectUri = location.substring(0, location.indexOf('?'));
		var response = exchange(clientId, parameter(location, "code"), redirectUri, VERIFIER);
		if (response.getStatus() != 200) {
			throw new AssertionError("No access: " + response.getStatus() + " " + response.getContentAsString());
		}
		return tokens(response);
	}

	public Tokens connect(String redirectUri, GmId gm) throws Exception {
		var clientId = clientOf(redirectUri);
		return allow(clientId, askFor(clientId, redirectUri, gm), gm);
	}

	/** @return where the browser goes after "Allow" */
	String answer(String clientId, String state, GmId gm) throws Exception {
		return answer(clientId, state, gm, new LinkedMultiValueMap<>());
	}

	/** @param more fields of the form */
	String answer(String clientId, String state, GmId gm, MultiValueMap<String, String> more) throws Exception {
		return http.perform(post("/oauth2/authorize").with(user(gm.value().toString()))
						.param("client_id", clientId).param("state", state).param("scope", "stories").params(more))
				.andExpect(status().isFound())
				.andReturn().getResponse().getRedirectedUrl();
	}

	MockHttpServletResponse exchange(String clientId, String code, String redirectUri, String verifier) throws Exception {
		return http.perform(post("/oauth2/token")
				.param("grant_type", "authorization_code").param("client_id", clientId).param("code", code)
				.param("redirect_uri", redirectUri).param("code_verifier", verifier)).andReturn().getResponse();
	}

	public MockHttpServletResponse renew(String clientId, String refresh) throws Exception {
		return http.perform(post("/oauth2/token")
				.param("grant_type", "refresh_token").param("client_id", clientId).param("refresh_token", refresh)).andReturn().getResponse();
	}

	static MockHttpServletRequestBuilder question(String clientId, String redirectUri) {
		return questionWithoutScopeAndChallenge(clientId, redirectUri)
				.queryParam("scope", "stories")
				.queryParam("code_challenge", challenge(VERIFIER)).queryParam("code_challenge_method", "S256");
	}

	static MockHttpServletRequestBuilder questionWithoutScopeAndChallenge(String clientId, String redirectUri) {
		return get("/oauth2/authorize")
				.queryParam("response_type", "code").queryParam("client_id", clientId).queryParam("redirect_uri", redirectUri)
				.queryParam("state", STATE_OF_THE_ASSISTANT);
	}

	static Tokens tokens(MockHttpServletResponse response) throws Exception {
		var body = JsonPath.parse(response.getContentAsString());
		return new Tokens(body.read("$.access_token"), body.read("$.refresh_token"));
	}

	static String parameter(String location, String name) {
		var value = UriComponentsBuilder.fromUriString(location).build().getQueryParams().getFirst(name);
		return value == null ? null : URLDecoder.decode(value, StandardCharsets.UTF_8);
	}

	static String challenge(String verifier) {
		try {
			var digest = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
			return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
		} catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}
}
