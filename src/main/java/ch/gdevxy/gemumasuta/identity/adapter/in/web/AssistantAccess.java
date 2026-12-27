package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.AssistantRights;
import ch.gdevxy.gemumasuta.identity.application.KnownAssistants;
import ch.gdevxy.gemumasuta.identity.domain.AccessAddress;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import ch.gdevxy.gemumasuta.shared.GmId;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import org.springframework.cache.support.NoOpCache;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.RequestCacheConfigurer;
import org.springframework.security.config.annotation.web.configurers.oauth2.server.authorization.OAuth2AuthorizationServerConfigurer;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.endpoint.OAuth2ParameterNames;
import org.springframework.security.oauth2.core.endpoint.PkceParameterNames;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationConsent;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationConsentService;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationServerMetadata;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationServerMetadataClaimNames;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationService;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationCodeAuthenticationProvider;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationCodeRequestAuthenticationContext;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationCodeRequestAuthenticationException;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationCodeRequestAuthenticationProvider;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationCodeRequestAuthenticationToken;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationConsentAuthenticationContext;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationConsentAuthenticationProvider;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationConsentAuthenticationToken;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2RefreshTokenAuthenticationProvider;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2TokenSingleUseRegistry;
import org.springframework.security.oauth2.server.authorization.settings.AuthorizationServerSettings;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.HeaderWriterFilter;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.util.Assert;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.util.UriUtils;

/** Lets the assistants we know ask a game master, and get and renew access. Everything else about OAuth stays closed. */
@Configuration(proxyBeanMethods = false)
class AssistantAccess {

	static final String AUTHORIZE = "/oauth2/authorize";
	static final String QUESTION_PAGE = "/connect";
	private static final String FAILED = QUESTION_PAGE + "?failed";
	private static final String TOKEN = "/oauth2/token";
	private static final String METADATA = "/.well-known/oauth-authorization-server";
	private static final String RESOURCE = "resource";
	private static final String ISSUER = "iss";
	private static final String BOOKS = "books";
	private static final String INVALID_TARGET = "invalid_target";
	private static final Pattern CODE_CHALLENGE = Pattern.compile("[A-Za-z0-9_-]{43}");
	private static final int LARGEST_BODY = 16 * 1024;

	@Bean
	@Order(1)
	SecurityFilterChain assistantAccessChain(HttpSecurity http, IdentitySettings settings, KnownAssistants assistants,
			OAuth2AuthorizationService authorizations, Connections connections, AccessTokens tokens, SecurityProblems problems) {
		var publicAddress = settings.publicAddress();
		Assert.hasText(publicAddress, "gemumasuta.identity.public-address has to say where the browser sees the application");
		var refresh = new RefreshWithoutSecret(assistants);
		var path = PathPatternRequestMatcher.withDefaults();
		var answers = path.matcher(HttpMethod.POST, AUTHORIZE);
		http
				.securityMatcher(new OrRequestMatcher(path.matcher(HttpMethod.GET, METADATA),
						path.matcher(HttpMethod.GET, AUTHORIZE), answers, path.matcher(HttpMethod.POST, TOKEN)))
				.with(new OAuth2AuthorizationServerConfigurer(), server -> server
						.registeredClientRepository(assistants)
						.authorizationService(authorizations)
						.authorizationConsentService(new AlwaysAsk())
						.tokenGenerator(tokens)
						.authorizationServerSettings(AuthorizationServerSettings.builder().issuer(publicAddress)
								.authorizationEndpoint(AUTHORIZE).tokenEndpoint(TOKEN).build())
						.authorizationServerMetadataEndpoint(metadata -> metadata.authorizationServerMetadataCustomizer(AssistantAccess::describe))
						.clientAuthentication(client -> client.authenticationConverter(refresh).authenticationProvider(refresh))
						.authorizationEndpoint(question -> question.consentPage(publicAddress + QUESTION_PAGE)
								.authorizationResponseHandler((_, response, answer) -> allow(response, (OAuth2AuthorizationCodeRequestAuthenticationToken) answer, publicAddress))
								.errorResponseHandler((_, response, failure) -> refuse(response, failure, assistants, publicAddress))
								.authorizationCodeRequestAuthenticationValidator(asked -> check(asked, publicAddress + AssistantDoor.PATH))
								.authenticationProviders(providers -> providers.forEach(provider -> ask(provider, connections))))
						.tokenEndpoint(token -> token.authenticationProviders(providers -> providers.forEach(AssistantAccess::letTheDatabaseDecide))))
				.addFilterAfter((request, response, chain) -> refuseForeignAnswers(answers, publicAddress, (HttpServletRequest) request, (HttpServletResponse) response, chain),
						HeaderWriterFilter.class)
				.addFilterAfter(new BodyLimit(LARGEST_BODY), HeaderWriterFilter.class)
				.authorizeHttpRequests(requests -> requests.requestMatchers(METADATA, TOKEN).permitAll().anyRequest().authenticated())
				.requestCache(RequestCacheConfigurer::disable)
				.exceptionHandling(errors -> errors.authenticationEntryPoint((request, response, _) -> signInFirst(request, response, assistants)).accessDeniedHandler(problems))
				.headers(SecurityConfiguration::protect);
		return http.build();
	}

	/** The browser sends no session along with the form of a foreign page, so a new one would take the place of the game master's own. */
	private static void refuseForeignAnswers(RequestMatcher answers, String publicAddress, HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws IOException, ServletException {
		var origin = request.getHeader(HttpHeaders.ORIGIN);
		if (origin != null && !origin.equals(publicAddress) && answers.matches(request)) {
			response.sendRedirect(FAILED);
		} else {
			chain.doFilter(request, response);
		}
	}

	private static void signInFirst(HttpServletRequest request, HttpServletResponse response, KnownAssistants assistants) throws IOException {
		response.sendRedirect(ReturnToQuestion.remember(request, assistants::isKnown) ? "/sign-in?connecting" : FAILED);
	}

	private static void allow(HttpServletResponse response, OAuth2AuthorizationCodeRequestAuthenticationToken asked, String issuer) throws IOException {
		var address = UriComponentsBuilder.fromUriString(asked.getRedirectUri());
		add(address, OAuth2ParameterNames.CODE, asked.getAuthorizationCode().getTokenValue());
		answer(response, address, asked, issuer);
	}

	/** Only an address that may receive access hears what went wrong. Everybody else stays here, without a word of what was sent. */
	private static void refuse(HttpServletResponse response, AuthenticationException failure, KnownAssistants assistants, String issuer) throws IOException {
		var asked = failure instanceof OAuth2AuthorizationCodeRequestAuthenticationException refusal ? refusal.getAuthorizationCodeRequestAuthentication() : null;
		var assistant = asked == null ? null : assistants.stored(asked.getClientId());
		if (assistant == null || !AccessAddress.isPublished(asked.getRedirectUri(), assistant.getRedirectUris())) {
			response.sendRedirect(FAILED);
			return;
		}
		var error = ((OAuth2AuthenticationException) failure).getError();
		var address = UriComponentsBuilder.fromUriString(asked.getRedirectUri());
		add(address, OAuth2ParameterNames.ERROR, error.getErrorCode());
		add(address, OAuth2ParameterNames.ERROR_DESCRIPTION, error.getDescription());
		answer(response, address, asked, issuer);
	}

	/** ChatGPT refuses an answer that does not say who gave it. */
	private static void answer(HttpServletResponse response, UriComponentsBuilder address, OAuth2AuthorizationCodeRequestAuthenticationToken asked, String issuer)
			throws IOException {
		add(address, OAuth2ParameterNames.STATE, asked.getState());
		add(address, ISSUER, issuer);
		response.sendRedirect(address.build(true).toUriString());
	}

	private static void add(UriComponentsBuilder address, String name, @Nullable String value) {
		if (value != null) {
			address.queryParam(name, UriUtils.encode(value, StandardCharsets.UTF_8));
		}
	}

	private static void check(OAuth2AuthorizationCodeRequestAuthenticationContext context, String resource) {
		OAuth2AuthorizationCodeRequestAuthenticationToken asked = context.getAuthentication();
		if (!AccessAddress.isPublished(asked.getRedirectUri(), context.getRegisteredClient().getRedirectUris()) || hasControlCharacters(asked.getState())) {
			throw new OAuth2AuthorizationCodeRequestAuthenticationException(new OAuth2Error(OAuth2ErrorCodes.INVALID_REQUEST), null);
		}
		if (!asked.getScopes().equals(context.getRegisteredClient().getScopes())) {
			throw new OAuth2AuthorizationCodeRequestAuthenticationException(new OAuth2Error(OAuth2ErrorCodes.INVALID_SCOPE), asked);
		}
		if (asked.getAdditionalParameters().get(PkceParameterNames.CODE_CHALLENGE) instanceof String challenge && !CODE_CHALLENGE.matcher(challenge).matches()) {
			throw new OAuth2AuthorizationCodeRequestAuthenticationException(new OAuth2Error(OAuth2ErrorCodes.INVALID_REQUEST), asked);
		}
		var wanted = asked.getAdditionalParameters().get(RESOURCE);
		if (wanted != null && !wanted.equals(resource)) {
			throw new OAuth2AuthorizationCodeRequestAuthenticationException(new OAuth2Error(INVALID_TARGET), asked);
		}
	}

	private static boolean hasControlCharacters(@Nullable String state) {
		return state != null && state.chars().anyMatch(Character::isISOControl);
	}

	private static void ask(Object provider, Connections connections) {
		if (provider instanceof OAuth2AuthorizationCodeRequestAuthenticationProvider question) {
			question.setAuthorizationConsentRequired(_ -> true);
		} else if (provider instanceof OAuth2AuthorizationConsentAuthenticationProvider answer) {
			answer.setAuthorizationConsentCustomizer(given -> keepAnswerAboutBooks(given, connections));
		}
	}

	/** A page that does not ask about books does not send this, and then it is a no. */
	private static void keepAnswerAboutBooks(OAuth2AuthorizationConsentAuthenticationContext given, Connections connections) {
		OAuth2AuthorizationConsentAuthenticationToken answer = given.getAuthentication();
		connections.answerBooks(new GmId(UUID.fromString(given.getAuthorization().getPrincipalName())), answer.getState(),
				"true".equals(answer.getAdditionalParameters().get(BOOKS)));
	}

	/** Spring notices a second use only in memory and for minutes. The database notices it always, so it has the only say. */
	private static void letTheDatabaseDecide(Object provider) {
		var never = new OAuth2TokenSingleUseRegistry(new NoOpCache("single use"));
		if (provider instanceof OAuth2AuthorizationCodeAuthenticationProvider code) {
			code.setTokenSingleUseRegistry(never);
		} else if (provider instanceof OAuth2RefreshTokenAuthenticationProvider refresh) {
			refresh.setTokenSingleUseRegistry(never);
		}
	}

	private static void describe(OAuth2AuthorizationServerMetadata.Builder metadata) {
		metadata.claims(claims -> {
			claims.keySet().retainAll(List.of(OAuth2AuthorizationServerMetadataClaimNames.ISSUER,
					OAuth2AuthorizationServerMetadataClaimNames.AUTHORIZATION_ENDPOINT, OAuth2AuthorizationServerMetadataClaimNames.TOKEN_ENDPOINT,
					OAuth2AuthorizationServerMetadataClaimNames.RESPONSE_TYPES_SUPPORTED,
					OAuth2AuthorizationServerMetadataClaimNames.CODE_CHALLENGE_METHODS_SUPPORTED));
			claims.putAll(Map.of(
					"client_id_metadata_document_supported", true,
					"authorization_response_iss_parameter_supported", true,
					OAuth2AuthorizationServerMetadataClaimNames.TOKEN_ENDPOINT_AUTH_METHODS_SUPPORTED, List.of("none"),
					OAuth2AuthorizationServerMetadataClaimNames.GRANT_TYPES_SUPPORTED, List.of("authorization_code", "refresh_token"),
					OAuth2AuthorizationServerMetadataClaimNames.SCOPES_SUPPORTED, List.of(AssistantRights.SCOPE)));
		});
	}

	/** Remembers no answer, so that the question is asked for every connection. */
	private static class AlwaysAsk implements OAuth2AuthorizationConsentService {

		@Override
		public void save(OAuth2AuthorizationConsent consent) {
		}

		@Override
		public void remove(OAuth2AuthorizationConsent consent) {
		}

		@Override
		public @Nullable OAuth2AuthorizationConsent findById(String registeredClientId, String principalName) {
			return null;
		}
	}
}
