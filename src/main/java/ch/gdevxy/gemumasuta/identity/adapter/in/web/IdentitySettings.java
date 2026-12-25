package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import java.util.Set;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param publicAddress where the browser sees the application. Taken from the request unless it is set
 * @param invited the email addresses that may sign in with a provider, or * for everybody
 */
@ConfigurationProperties("gemumasuta.identity")
record IdentitySettings(@DefaultValue Client google, @DefaultValue Client github, @DefaultValue("{baseUrl}") String publicAddress,
		@DefaultValue Set<String> invited) {

	record Client(@DefaultValue("") String clientId, @DefaultValue("") String clientSecret) {

		boolean isConfigured() {
			return !clientId.isBlank();
		}

		@Override
		public String toString() {
			return "Client[configured=" + isConfigured() + "]";
		}
	}
}
