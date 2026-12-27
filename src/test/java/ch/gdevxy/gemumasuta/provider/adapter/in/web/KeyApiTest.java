package ch.gdevxy.gemumasuta.provider.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ch.gdevxy.gemumasuta.identity.adapter.in.web.AssistantFlow;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Account;
import ch.gdevxy.gemumasuta.identity.domain.ExternalIdentity;
import ch.gdevxy.gemumasuta.provider.AiAccess;
import ch.gdevxy.gemumasuta.provider.AiClient;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.provider.ProviderTest;
import ch.gdevxy.gemumasuta.provider.Trouble;
import ch.gdevxy.gemumasuta.provider.application.ClientFactory;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@ProviderTest
@ExtendWith(OutputCaptureExtension.class)
@TestPropertySource(properties = {"logging.level.org.springframework.web=trace", "logging.level.org.springframework.jdbc=trace"})
class KeyApiTest {

	private static final String KEY = "not-a-real-key-00004f2a";
	private static final String OTHER = "not-a-real-key-0000beef";

	@Autowired
	MockMvc http;
	@Autowired
	AiAccess access;
	@Autowired
	SignIn signIn;
	@MockitoBean(name = "geminiClients", enforceOverride = true)
	ClientFactory gemini;
	@MockitoBean(name = "openAiClients", enforceOverride = true)
	ClientFactory openAi;

	private final AiClient client = mock();
	private GmId gm;

	@BeforeEach
	void providers_that_accept_every_key() {
		gm = signIn.with(new ExternalIdentity("test", UUID.randomUUID().toString()), new Account.Profile("Nova", null)).id();
		reset(client);
		when(gemini.provider()).thenReturn(AiProvider.GEMINI);
		when(openAi.provider()).thenReturn(AiProvider.OPENAI);
		when(gemini.open(any())).thenReturn(client);
		when(openAi.open(any())).thenReturn(client);
	}

	@Test
	void without_keys_everything_is_open() throws Exception {
		sources(gm).andExpect(status().isOk())
				.andExpect(content().json("""
						{"providers": [{"provider": "GEMINI", "name": "Gemini", "keyEnding": null}, {"provider": "OPENAI", "name": "OpenAI", "keyEnding": null}],
						 "painting": null, "writing": null}"""));
	}

	@Test
	void a_key_is_kept_and_only_its_ending_comes_back() throws Exception {
		add("OPENAI", "  " + KEY + "\\n").andExpect(status().isOk())
				.andExpect(content().string(not(containsString(KEY))))
				.andExpect(jsonPath("$.providers[1].keyEnding").value("4f2a"))
				.andExpect(jsonPath("$.painting").value("OPENAI"))
				.andExpect(jsonPath("$.writing").value("OPENAI"));

		sources(gm).andExpect(content().string(not(containsString(KEY)))).andExpect(jsonPath("$.providers[1].keyEnding").value("4f2a"));
		verify(openAi).open(new ApiKey(KEY));
		verify(client).close();
	}

	@Test
	void a_key_the_provider_refuses_is_not_kept() throws Exception {
		add("GEMINI", OTHER);
		checkFailsWith(Trouble.KEY_REFUSED);

		add("GEMINI", KEY).andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value("Gemini doesn't accept this key. Check that you copied all of it and that it may be used."));

		sources(gm).andExpect(jsonPath("$.providers[0].keyEnding").value("beef"));
		verify(client, times(2)).close();
	}

	@Test
	void a_key_that_may_not_be_used_here_is_not_called_wrong() throws Exception {
		checkFailsWith(Trouble.NOT_ALLOWED);

		add("GEMINI", KEY).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.detail")
				.value("Gemini doesn't let this key be used here, so it was not kept. Check at Google AI Studio what the key and its account may do."));

		sources(gm).andExpect(jsonPath("$.providers[0].keyEnding").isEmpty());
	}

	@ParameterizedTest
	@EnumSource(names = {"UNREACHABLE", "UNKNOWN", "TURNED_DOWN"})
	void when_the_provider_cannot_be_asked_the_earlier_key_stays(Trouble trouble) throws Exception {
		add("GEMINI", OTHER);
		checkFailsWith(trouble);

		add("GEMINI", KEY).andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.detail").value("Gemini could not check your key just now, so it was not kept. Try again in a moment."));

		sources(gm).andExpect(jsonPath("$.providers[0].keyEnding").value("beef"));
		verify(client, times(2)).close();
	}

	@ParameterizedTest
	@EnumSource(names = {"NO_CREDIT", "NO_BILLING", "DAY_USED_UP", "BUSY"})
	void a_key_without_credit_is_kept(Trouble trouble) throws Exception {
		checkFailsWith(trouble);

		add("GEMINI", KEY).andExpect(status().isOk()).andExpect(jsonPath("$.providers[0].keyEnding").value("4f2a"));
	}

	@ParameterizedTest
	@ValueSource(strings = {"{}", "{\"key\": null}", "{\"key\": \"short\"}"})
	void what_cannot_be_a_key_is_not_tried(String body) throws Exception {
		http.perform(as(gm, put("/api/ai/keys/GEMINI")).content(body)).andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.detail").value("This doesn't look like a key. Copy it again from where you made it."));

		verify(gemini, never()).open(any());
	}

	@Test
	void each_job_goes_to_the_one_that_was_chosen() throws Exception {
		add("GEMINI", KEY);
		add("OPENAI", OTHER).andExpect(jsonPath("$.painting").value("GEMINI")).andExpect(jsonPath("$.writing").value("GEMINI"));

		choose("{\"painting\": \"OPENAI\", \"writing\": \"GEMINI\"}").andExpect(status().isOk())
				.andExpect(jsonPath("$.painting").value("OPENAI")).andExpect(jsonPath("$.writing").value("GEMINI"));

		access.open(gm, Job.PAINTING).orElseThrow();
		verify(openAi, times(2)).open(new ApiKey(OTHER));
		access.open(gm, AiProvider.GEMINI).orElseThrow();
		verify(gemini, times(2)).open(new ApiKey(KEY));
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"{\"painting\": \"OPENAI\", \"writing\": \"GEMINI\"} | There is no key for OpenAI yet. Add one first.",
			"{\"painting\": \"GEMINI\"} | Choose one that paints and one that writes."
	})
	void the_choice_needs_a_key(String choice, String message) throws Exception {
		add("GEMINI", KEY);

		choose(choice).andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.detail").value(message));
	}

	@Test
	void removing_twice_is_fine() throws Exception {
		add("GEMINI", KEY);

		for (int time = 0; time < 2; time++) {
			http.perform(as(gm, delete("/api/ai/keys/GEMINI"))).andExpect(status().isOk())
					.andExpect(jsonPath("$.providers[0].keyEnding").isEmpty()).andExpect(jsonPath("$.painting").isEmpty());
		}
		assertThat(access.has(gm, Job.WRITING)).isFalse();
		assertThat(access.open(gm, Job.WRITING)).isEmpty();
		assertThat(access.open(gm, AiProvider.GEMINI)).isEmpty();
	}

	@Test
	void nobody_sees_the_sources_of_somebody_else() throws Exception {
		var somebodyElse = new GmId(UUID.randomUUID());
		add("GEMINI", KEY);

		sources(somebodyElse).andExpect(jsonPath("$.providers[0].keyEnding").isEmpty()).andExpect(jsonPath("$.painting").isEmpty());
		assertThat(access.has(gm, Job.PAINTING)).isTrue();
		assertThat(access.has(somebodyElse, Job.PAINTING)).isFalse();
		assertThat(access.open(somebodyElse, AiProvider.GEMINI)).isEmpty();
	}

	@Test
	void an_assistant_cannot_reach_the_keys() throws Exception {
		var token = "Bearer " + new AssistantFlow(http).connect(AssistantFlow.CLAUDE, gm).access();

		http.perform(get("/api/ai").header("Authorization", token)).andExpect(status().isUnauthorized());
		http.perform(put("/api/ai/keys/GEMINI").with(csrf()).header("Authorization", token)
				.contentType(MediaType.APPLICATION_JSON).content(typed(KEY))).andExpect(status().isUnauthorized());
	}

	@Test
	void a_key_never_reaches_the_log(CapturedOutput output) throws Exception {
		add("GEMINI", KEY).andExpect(status().isOk());
		for (var trouble : Trouble.values()) {
			checkFailsWith(trouble);
			add("GEMINI", KEY);
		}
		sources(gm);

		assertThat(output).contains("KeyRequest[...]").doesNotContain(KEY);
	}

	private void checkFailsWith(Trouble trouble) {
		var failure = new IllegalStateException("The provider quotes " + KEY);
		doThrow(failure).when(gemini).check(client);
		when(client.troubleIn(failure)).thenReturn(trouble);
	}

	private ResultActions sources(GmId who) throws Exception {
		return http.perform(as(who, get("/api/ai")));
	}

	private ResultActions add(String provider, String key) throws Exception {
		return http.perform(as(gm, put("/api/ai/keys/" + provider)).content(typed(key)));
	}

	private ResultActions choose(String choice) throws Exception {
		return http.perform(as(gm, put("/api/ai/choice")).content(choice));
	}

	private static String typed(String key) {
		return "{\"key\": \"" + key + "\"}";
	}

	private static MockHttpServletRequestBuilder as(GmId who, MockHttpServletRequestBuilder request) {
		return request.with(user(who.value().toString())).with(csrf()).contentType(MediaType.APPLICATION_JSON);
	}
}
