package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("gemumasuta.identity")
record IdentitySettings(@DefaultValue Client google, @DefaultValue Client github) {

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
