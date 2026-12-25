package ch.gdevxy.gemumasuta.identity.domain;

/** Who someone is at a sign-in provider. The only thing that links a sign-in to an account, never the email. */
public record ExternalIdentity(String provider, String subject) {

	public ExternalIdentity {
		if (provider == null || provider.isBlank() || subject == null || subject.isBlank()) {
			throw new IllegalArgumentException("An external identity needs a provider and a subject");
		}
	}
}
