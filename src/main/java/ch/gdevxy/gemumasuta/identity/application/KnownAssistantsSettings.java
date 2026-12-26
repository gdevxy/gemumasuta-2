package ch.gdevxy.gemumasuta.identity.application;

import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.util.Assert;

/** @param documents the addresses at which the assistants that may ask for access describe themselves. No other address is ever fetched */
@ConfigurationProperties("gemumasuta.identity.assistants")
record KnownAssistantsSettings(@DefaultValue Set<String> documents) {

	private static final Pattern ADDRESS = Pattern.compile("(https://[a-z0-9.-]+(:[0-9]+)?|http://localhost:[0-9]+)/[A-Za-z0-9._/-]+");

	KnownAssistantsSettings {
		Assert.isTrue(documents.stream().allMatch(address -> ADDRESS.matcher(address).matches()),
				"gemumasuta.identity.assistants.documents has to list addresses like https://www.example.org/client.json");
	}
}
