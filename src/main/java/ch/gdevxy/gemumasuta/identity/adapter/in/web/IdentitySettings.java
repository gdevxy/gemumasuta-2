package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.util.Assert;
import org.springframework.util.StringUtils;

/**
 * @param publicAddress where the browser sees the application, without a slash at the end
 * @param invited the email addresses that may sign in with a provider, or * for everybody
 */
@ConfigurationProperties("gemumasuta.identity")
record IdentitySettings(@DefaultValue Client google, @DefaultValue Client github, String publicAddress,
		@DefaultValue Set<String> invited) {

	private static final Pattern ORIGIN = Pattern.compile("https?://[a-z0-9.-]+(:[0-9]+)?");

	IdentitySettings {
		Assert.isTrue(!StringUtils.hasText(publicAddress) || ORIGIN.matcher(publicAddress).matches(),
				"gemumasuta.identity.public-address has to look like https://www.example.org, in lower case and without a slash at the end");
	}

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
