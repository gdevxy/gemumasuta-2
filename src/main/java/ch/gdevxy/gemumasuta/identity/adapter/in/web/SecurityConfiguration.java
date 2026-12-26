package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.config.annotation.web.configurers.RequestCacheConfigurer;
import org.springframework.security.config.annotation.web.configurers.oauth2.client.OAuth2LoginConfigurer;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.client.web.HttpSessionOAuth2AuthorizedClientRepository;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;

@Configuration(proxyBeanMethods = false)
class SecurityConfiguration {

	private static final String[] PUBLIC_READS = {
			"/api/sign-in-options", "/api/pictures/{id}", "/api/table/{code}", "/api/table/{code}/stream", "/api/table/{code}/picture", "/actuator/health",
			ConnectionController.CONTINUE
	};

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, SignInProviders providers, ProviderSignIn providerSignIn,
			Optional<LocalSignInController> localSignIn, SecurityProblems problems,
			@Value("${server.servlet.session.cookie.secure}") boolean secureCookies) {
		http
				.authorizeHttpRequests(requests -> {
					requests.dispatcherTypeMatchers(DispatcherType.ASYNC, DispatcherType.ERROR).permitAll();
					requests.requestMatchers(HttpMethod.GET, PUBLIC_READS).permitAll();
					if (localSignIn.isPresent()) {
						requests.requestMatchers(HttpMethod.POST, LocalSignInController.PATH).permitAll();
					}
					requests.requestMatchers("/api/**").authenticated();
					requests.anyRequest().denyAll();
				})
				.csrf(csrf -> csrf.spa().csrfTokenRepository(csrfCookie(secureCookies)))
				.sessionManagement(sessions -> sessions.sessionFixation(fixation -> fixation.changeSessionId()))
				.requestCache(RequestCacheConfigurer::disable)
				.exceptionHandling(errors -> errors.authenticationEntryPoint(problems).accessDeniedHandler(problems))
				.logout(logout -> logout.logoutUrl("/api/sign-out")
						.logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
				.headers(SecurityConfiguration::protect);
		if (!providers.names().isEmpty()) {
			http.oauth2Login(login -> signInWithProviders(login, providers, providerSignIn));
		}
		return http.build();
	}

	static void protect(HeadersConfigurer<HttpSecurity> headers) {
		headers
				.contentSecurityPolicy(policy -> policy.policyDirectives("default-src 'none'; frame-ancestors 'none'"))
				.referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.SAME_ORIGIN));
	}

	private static CookieCsrfTokenRepository csrfCookie(boolean secure) {
		var cookie = CookieCsrfTokenRepository.withHttpOnlyFalse();
		cookie.setCookieCustomizer(settings -> settings.secure(secure));
		return cookie;
	}

	private static void signInWithProviders(OAuth2LoginConfigurer<HttpSecurity> login, SignInProviders providers, ProviderSignIn providerSignIn) {
		login.clientRegistrationRepository(providers)
				.authorizedClientRepository(new HttpSessionOAuth2AuthorizedClientRepository())
				.redirectionEndpoint(callback -> callback.baseUri(SignInProviders.CALLBACK_PATH + "*"))
				.userInfoEndpoint(users -> users
						.userService(providerSignIn::loadOAuth2User)
						.oidcUserService(providerSignIn::loadOidcUser))
				.successHandler((request, response, _) -> goOn(request, response))
				.failureHandler((_, response, failure) -> response.sendRedirect(isUninvited(failure) ? "/sign-in?not-invited" : "/sign-in?failed"));
	}

	static void goOn(HttpServletRequest request, HttpServletResponse response) throws IOException {
		WebSessions.keepSignedIn(request);
		response.sendRedirect(ReturnToQuestion.next(request));
	}

	private static boolean isUninvited(AuthenticationException failure) {
		return failure instanceof OAuth2AuthenticationException refusal && GuestList.NOT_INVITED.equals(refusal.getError().getErrorCode());
	}
}
