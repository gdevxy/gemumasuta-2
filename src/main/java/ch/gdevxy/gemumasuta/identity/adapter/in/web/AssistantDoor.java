package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.AssistantRights;
import ch.gdevxy.gemumasuta.identity.application.SignIn;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.CsrfConfigurer;
import org.springframework.security.config.annotation.web.configurers.RequestCacheConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.DefaultOAuth2AuthenticatedPrincipal;
import org.springframework.security.oauth2.core.OAuth2AuthenticatedPrincipal;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.server.resource.BearerTokenError;
import org.springframework.security.oauth2.server.resource.OAuth2ProtectedResourceMetadata;
import org.springframework.security.oauth2.server.resource.OAuth2ProtectedResourceMetadataClaimNames;
import org.springframework.security.oauth2.server.resource.introspection.BadOpaqueTokenException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;

/** Where assistants come in. Only the access a game master allowed opens it, and that access opens nothing else. */
@Configuration(proxyBeanMethods = false)
class AssistantDoor {

	static final String PATH = "/mcp";
	private static final String METADATA = "/.well-known/oauth-protected-resource";
	private static final int LARGEST_BODY = 2 * 1024 * 1024;
	private static final String ASSISTANT = "assistant";
	private static final String CONNECTION = "connection";
	private static final String LANGUAGE = "language";
	private static final String BOOKS = "books";

	@Bean
	@Order(2)
	SecurityFilterChain assistantDoorChain(HttpSecurity http, IdentitySettings settings, Connections connections, SignIn signIn, RequestLimit limit) {
		var publicAddress = settings.publicAddress();
		var showTheWay = showTheWay(publicAddress);
		http
				.securityMatcher(PATH, PATH + "/**", METADATA + "/**")
				.oauth2ResourceServer(door -> door
						.opaqueToken(access -> access.introspector(token -> caller(connections, signIn, token)))
						.authenticationEntryPoint(showTheWay)
						.protectedResourceMetadata(metadata -> metadata.protectedResourceMetadataCustomizer(description -> describe(description, publicAddress))))
				.authorizeHttpRequests(requests -> requests
						.dispatcherTypeMatchers(DispatcherType.ASYNC).permitAll()
						.anyRequest().authenticated())
				.addFilterAfter((request, response, chain) -> limitRequests(limit, request, (HttpServletResponse) response, chain), AuthorizationFilter.class)
				.addFilterAfter(new BodyLimit(LARGEST_BODY), AuthorizationFilter.class)
				.sessionManagement(sessions -> sessions.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.csrf(CsrfConfigurer::disable)
				.requestCache(RequestCacheConfigurer::disable)
				.exceptionHandling(errors -> errors.authenticationEntryPoint(showTheWay))
				.headers(SecurityConfiguration::protect);
		return http.build();
	}

	private static OAuth2AuthenticatedPrincipal caller(Connections connections, SignIn signIn, String token) {
		var connection = connections.using(token).orElseThrow(() -> new BadOpaqueTokenException("Unknown or expired"));
		var about = new HashMap<String, Object>(Map.of(ASSISTANT, connection.assistant(), CONNECTION, connection.id(), BOOKS, connection.books()));
		Optional.ofNullable(signIn.account(connection.gm()).language()).ifPresent(language -> about.put(LANGUAGE, language));
		return new DefaultOAuth2AuthenticatedPrincipal(connection.gm().value().toString(), about, List.of());
	}

	/** An answer that is streamed passes here again, and counts once. */
	private static void limitRequests(RequestLimit limit, ServletRequest request, HttpServletResponse response, FilterChain chain)
			throws IOException, ServletException {
		var authentication = SecurityContextHolder.getContext().getAuthentication();
		var wait = request.getDispatcherType() == DispatcherType.REQUEST && authentication.getPrincipal() instanceof OAuth2AuthenticatedPrincipal caller
				? limit.ask(caller.getAttribute(CONNECTION))
				: Duration.ZERO;
		if (wait.isZero()) {
			chain.doFilter(request, response);
		} else {
			LastMinute.refuse(response, wait);
		}
	}

	/** Spring's own answer names the host the request came to, which behind the Worker is the wrong one. */
	private static AuthenticationEntryPoint showTheWay(String publicAddress) {
		var way = "resource_metadata=\"%s\", scope=\"%s\"".formatted(publicAddress + METADATA + PATH, AssistantRights.SCOPE);
		return (_, response, failure) -> {
			if (failure instanceof OAuth2AuthenticationException refusal && refusal.getError() instanceof BearerTokenError error) {
				response.setStatus(error.getHttpStatus().value());
				response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer error=\"%s\", %s".formatted(error.getErrorCode(), way));
			} else {
				response.setStatus(HttpStatus.UNAUTHORIZED.value());
				response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer " + way);
			}
		};
	}

	private static void describe(OAuth2ProtectedResourceMetadata.Builder description, String publicAddress) {
		description.resource(publicAddress + PATH)
				.authorizationServer(publicAddress)
				.scope(AssistantRights.SCOPE)
				.claims(claims -> claims.remove(OAuth2ProtectedResourceMetadataClaimNames.TLS_CLIENT_CERTIFICATE_BOUND_ACCESS_TOKENS));
	}
}
