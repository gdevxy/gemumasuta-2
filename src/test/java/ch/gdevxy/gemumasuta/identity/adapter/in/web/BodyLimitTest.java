package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow.CLAUDE;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublisher;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.filter.FormContentFilter;

/** Against a real server, because it is the server that reads forms. */
@ApplicationModuleTest(extraIncludes = "shared", webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@Import({TestDatabase.class, TimeForLimits.class, AssistantDoorTest.BehindTheDoor.class})
@ActiveProfiles("test")
@TestPropertySource(properties = "spring.ai.mcp.server.enabled=false")
class BodyLimitTest {

	private static final String FORM = "application/x-www-form-urlencoded";
	private static final String JSON = "application/json";
	private static final int KILOBYTE = 1024;

	@LocalServerPort
	int port;
	@Autowired
	MockMvc http;
	@Autowired
	SignIn signIn;
	@Autowired
	ObjectProvider<FormContentFilter> formsOfOtherMethods;

	@ParameterizedTest
	@CsvSource({
			"/oauth2/register, application/json", "/oauth2/%72egister, application/json", "/oauth2/register, application/x-www-form-urlencoded",
			"/oauth2/token, application/x-www-form-urlencoded", "/oauth2/authorize, application/x-www-form-urlencoded",
			"/oauth2/token, multipart/form-data; boundary=x"})
	void a_visitor_cannot_send_more_than_16_kilobytes(String path, String type) throws Exception {
		var large = "a=" + "x".repeat(16 * KILOBYTE);

		assertThat(send(path, type, announced(large), null).statusCode()).isEqualTo(413);
		assertThat(send(path, type, unannounced(large), null).statusCode()).isEqualTo(413);
	}

	@Test
	void a_small_request_arrives_whole_whether_it_says_its_size_or_not() throws Exception {
		var registration = "{\"redirect_uris\": [\"%s\"]}".formatted(CLAUDE);
		var renewal = "grant_type=refresh_token&client_id=unknown&refresh_token=a%2Bb";

		for (var body : new BodyPublisher[] {announced(registration), unannounced(registration)}) {
			assertThat(send("/oauth2/register", JSON, body, null).statusCode()).isEqualTo(201);
		}
		for (var body : new BodyPublisher[] {announced(renewal), unannounced(renewal)}) {
			assertThat(send("/oauth2/token", FORM, body, null).body()).contains("invalid_client");
		}
	}

	@Test
	void an_assistant_cannot_send_more_than_2_megabytes() throws Exception {
		var gm = signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile("Nova", null)).id();
		var access = new AssistantFlow(http).connect(CLAUDE, gm).access();
		var most = "x".repeat(2 * KILOBYTE * KILOBYTE);

		assertThat(send("/mcp", JSON, announced(most), access).statusCode()).isEqualTo(200);
		assertThat(send("/mcp", JSON, unannounced(most), access).statusCode()).isEqualTo(200);
		assertThat(send("/mcp", JSON, announced(most + "x"), access).statusCode()).isEqualTo(413);
		assertThat(send("/mcp", JSON, unannounced(most + "x"), access).statusCode()).isEqualTo(413);
	}

	@Test
	void forms_of_other_methods_are_not_read_before_anybody_checked_the_request() {
		assertThat(formsOfOtherMethods.stream()).isEmpty();
	}

	private HttpResponse<String> send(String path, String type, BodyPublisher body, String access) throws Exception {
		var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).header("Content-Type", type).POST(body);
		if (access != null) {
			request.header("Authorization", "Bearer " + access);
		}
		try (var client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) {
			return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
		}
	}

	private static BodyPublisher announced(String body) {
		return BodyPublishers.ofString(body);
	}

	private static BodyPublisher unannounced(String body) {
		return BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)));
	}
}
