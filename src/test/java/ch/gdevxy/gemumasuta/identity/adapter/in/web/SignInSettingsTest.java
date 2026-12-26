package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import ch.gdevxy.gemumasuta.identity.application.SignIn;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

class SignInSettingsTest {

	private final ApplicationContextRunner application = new ApplicationContextRunner()
			.withBean(SignIn.class, () -> mock(SignIn.class))
			.withUserConfiguration(SignInBeans.class);

	@Test
	void without_settings_there_is_no_way_to_sign_in_and_the_application_still_starts() {
		application.run(context -> {
			assertThat(context).hasNotFailed().doesNotHaveBean(LocalSignInController.class);
			assertThat(context.getBean(SignInProviders.class).names()).isEmpty();
		});
	}

	@ParameterizedTest
	@ValueSource(strings = {"", "false", "yes", "1"})
	void local_sign_in_needs_exactly_true(String value) {
		application.withPropertyValues("gemumasuta.identity.local-sign-in=" + value)
				.run(context -> assertThat(context).doesNotHaveBean(LocalSignInController.class));
	}

	@ParameterizedTest
	@ValueSource(strings = {"127.0.0.1", "::1", "localhost"})
	void local_sign_in_works_on_this_machine_only(String address) {
		localSignInAt(address, "false").run(context -> assertThat(context).hasSingleBean(LocalSignInController.class));
	}

	@ParameterizedTest
	@ValueSource(strings = {"", "0.0.0.0", "::", "192.168.1.20"})
	void the_application_refuses_to_start_when_others_could_reach_local_sign_in(String address) {
		localSignInAt(address, "false").run(context -> assertThat(context).getFailure().rootCause()
				.hasMessageContaining("gemumasuta.identity.local-sign-in"));
	}

	@Test
	void the_application_refuses_to_start_with_local_sign_in_and_production_cookies() {
		localSignInAt("127.0.0.1", "true").run(context -> assertThat(context).hasFailed());
	}

	private ApplicationContextRunner localSignInAt(String address, String secureCookie) {
		return application.withPropertyValues("gemumasuta.identity.local-sign-in=true", "server.address=" + address,
				"server.servlet.session.cookie.secure=" + secureCookie);
	}

	@Test
	void only_providers_with_a_client_id_are_offered() {
		application.withPropertyValues("gemumasuta.identity.google.client-id=", "gemumasuta.identity.github.client-id=id",
						"gemumasuta.identity.github.client-secret=secret")
				.run(context -> assertThat(context.getBean(SignInProviders.class).names()).containsExactly("github"));
	}

	@Test
	void behind_a_proxy_the_callback_is_at_the_public_address() {
		application.withPropertyValues("gemumasuta.identity.github.client-id=id", "gemumasuta.identity.github.client-secret=secret",
						"gemumasuta.identity.public-address=https://www.example.org")
				.run(context -> assertThat(context.getBean(SignInProviders.class).findByRegistrationId("github").getRedirectUri())
						.isEqualTo("https://www.example.org/gemumasuta/login/oauth2/code/{registrationId}"));
	}

	@ParameterizedTest
	@ValueSource(strings = {"https://www.example.org/", "https://www.example.org/app", "https://www.example.org?x", "www.example.org", "ftp://www.example.org", "https://", "not an address"})
	void the_application_refuses_to_start_with_a_public_address_that_nothing_can_be_added_to(String address) {
		application.withPropertyValues("gemumasuta.identity.public-address=" + address)
				.run(context -> assertThat(context).getFailure().rootCause()
						.hasMessageContaining("gemumasuta.identity.public-address").hasMessageContaining("without a slash at the end"));
	}

	@Configuration(proxyBeanMethods = false)
	@EnableConfigurationProperties(IdentitySettings.class)
	@Import({SignInProviders.class, LocalSignInController.class})
	static class SignInBeans {
	}
}
