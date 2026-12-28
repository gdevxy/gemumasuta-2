package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.stereotype.Component;

/** The configured providers only. Unlike Spring's own repository, it may be empty. */
@Component
class SignInProviders implements ClientRegistrationRepository {

	static final String CALLBACK_PATH = "/gemumasuta/login/oauth2/code/";

	private final String publicAddress;
	private final Map<String, ClientRegistration> registrations = new LinkedHashMap<>();

	SignInProviders(IdentitySettings settings) {
		publicAddress = settings.publicAddress();
		for (var provider : SignInProvider.values()) {
			register(provider, provider.clientIn(settings));
		}
	}

	private void register(SignInProvider provider, IdentitySettings.Client client) {
		if (client.isConfigured()) {
			registrations.put(provider.id(), provider.registration()
					.clientId(client.clientId())
					.clientSecret(client.clientSecret())
					.redirectUri(publicAddress + CALLBACK_PATH + "{registrationId}")
					.build());
		}
	}

	List<String> names() {
		return List.copyOf(registrations.keySet());
	}

	@Override
	public ClientRegistration findByRegistrationId(String registrationId) {
		return registrations.get(registrationId);
	}
}
