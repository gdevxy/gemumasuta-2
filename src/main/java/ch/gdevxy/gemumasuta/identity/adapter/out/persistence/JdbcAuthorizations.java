package ch.gdevxy.gemumasuta.identity.adapter.out.persistence;

import ch.gdevxy.gemumasuta.identity.application.AssistantRights;
import ch.gdevxy.gemumasuta.identity.application.IssuedValue;
import java.security.Principal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2RefreshToken;
import org.springframework.security.oauth2.core.OAuth2Token;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.endpoint.OAuth2ParameterNames;
import org.springframework.security.oauth2.core.endpoint.PkceParameterNames;
import org.springframework.security.oauth2.server.authorization.OAuth2Authorization;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationCode;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationService;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2AuthorizationCodeRequestAuthenticationException;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Keeps an authorization in the columns of its connection. Codes and tokens are stored as hashes, so one that was
 * loaded carries its hash instead of its value, marked by a prefix that no issued value has.
 */
@Repository
class JdbcAuthorizations implements OAuth2AuthorizationService {

	private static final String HASHED = "sha256:";
	private static final String VERSION = JdbcAuthorizations.class.getName() + ".version";
	private static final String REFRESH = JdbcAuthorizations.class.getName() + ".refresh";
	private static final String SELECT = """
			SELECT c.*, r.client_id FROM identity.connection c JOIN identity.assistant_registration r ON r.id = c.registration_id
			""";

	private final JdbcClient jdbc;
	private final TransactionTemplate ownTransaction;

	JdbcAuthorizations(JdbcClient jdbc, PlatformTransactionManager transactions) {
		this.jdbc = jdbc;
		this.ownTransaction = new TransactionTemplate(transactions);
		this.ownTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	@Override
	public void save(OAuth2Authorization authorization) {
		Integer version = authorization.getAttribute(VERSION);
		if (version == null) {
			ask(authorization);
		} else if (hasEnded(authorization)) {
			remove(authorization);
		} else if (!Boolean.TRUE.equals(ownTransaction.execute(_ -> update(authorization, version)))) {
			refuse(authorization);
		}
	}

	/** Both the code and the refresh token are only withdrawn by the library when somebody used them wrongly. */
	private static boolean hasEnded(OAuth2Authorization authorization) {
		var code = authorization.getToken(OAuth2AuthorizationCode.class);
		var refresh = authorization.getRefreshToken();
		return refresh == null ? code != null && code.isInvalidated() : refresh.isInvalidated();
	}

	/** Somebody was faster. Two uses of the same code or refresh token end the connection, two answers to a question do not. */
	private void refuse(OAuth2Authorization authorization) {
		if (authorization.getAccessToken() == null) {
			throw new OAuth2AuthorizationCodeRequestAuthenticationException(new OAuth2Error(OAuth2ErrorCodes.INVALID_REQUEST), null);
		}
		remove(authorization);
		throw new OAuth2AuthenticationException(OAuth2ErrorCodes.INVALID_GRANT);
	}

	private void ask(OAuth2Authorization authorization) {
		OAuth2AuthorizationRequest request = authorization.getAttribute(OAuth2AuthorizationRequest.class.getName());
		jdbc.sql("""
				INSERT INTO identity.connection (id, account_id, registration_id, redirect_uri, code_challenge, state, assistant_state)
				VALUES (:id, :account, :registration, :redirectUri, :codeChallenge, :state, :assistantState)
				""")
				.param("id", UUID.fromString(authorization.getId()))
				.param("account", UUID.fromString(authorization.getPrincipalName()))
				.param("registration", UUID.fromString(authorization.getRegisteredClientId()))
				.param("redirectUri", request.getRedirectUri())
				.param("codeChallenge", request.getAdditionalParameters().get(PkceParameterNames.CODE_CHALLENGE))
				.param("state", authorization.getAttribute(OAuth2ParameterNames.STATE))
				.param("assistantState", request.getState())
				.update();
	}

	private boolean update(OAuth2Authorization authorization, int version) {
		var code = authorization.getToken(OAuth2AuthorizationCode.class);
		var refreshHash = hash(authorization.getRefreshToken());
		var updated = jdbc.sql("""
				UPDATE identity.connection SET
					state = NULL, assistant_state = NULL,
					code_hash = :codeHash, code_expires_at = :codeExpiresAt, code_used = :codeUsed,
					access_hash = :accessHash, access_expires_at = :accessExpiresAt,
					refresh_hash = :refreshHash, refresh_expires_at = :refreshExpiresAt,
					last_used_at = now(), version = version + 1
				WHERE id = :id AND version = :version
				""")
				.param("codeHash", hash(code))
				.param("codeExpiresAt", expiry(code))
				.param("codeUsed", code != null && code.isInvalidated())
				.param("accessHash", hash(authorization.getAccessToken()))
				.param("accessExpiresAt", expiry(authorization.getAccessToken()))
				.param("refreshHash", refreshHash)
				.param("refreshExpiresAt", expiry(authorization.getRefreshToken()))
				.param("id", UUID.fromString(authorization.getId()))
				.param("version", version)
				.update() > 0;
		Refresh previous = authorization.getAttribute(REFRESH);
		if (updated && previous == null && refreshHash != null) {
			jdbc.sql("UPDATE identity.assistant_registration SET was_connected = true WHERE id = :id")
					.param("id", UUID.fromString(authorization.getRegisteredClientId()))
					.update();
		}
		if (updated && previous != null && !previous.hash().equals(refreshHash)) {
			jdbc.sql("INSERT INTO identity.spent_refresh_token (hash, connection_id, expires_at) VALUES (:hash, :connection, :expiresAt)")
					.param("hash", previous.hash())
					.param("expiresAt", previous.expiresAt().atOffset(ZoneOffset.UTC))
					.param("connection", UUID.fromString(authorization.getId()))
					.update();
		}
		return updated;
	}

	@Override
	public void remove(OAuth2Authorization authorization) {
		ownTransaction.executeWithoutResult(_ -> jdbc.sql("DELETE FROM identity.connection WHERE id = :id")
				.param("id", UUID.fromString(authorization.getId()))
				.update());
	}

	@Override
	public @Nullable OAuth2Authorization findById(String id) {
		return find("c.id = :value", UUID.fromString(id)).orElse(null);
	}

	@Override
	public @Nullable OAuth2Authorization findByToken(String token, @Nullable OAuth2TokenType type) {
		return switch (type == null ? "" : type.getValue()) {
			case OAuth2ParameterNames.STATE -> IssuedValue.isPossible(token) ? find("c.state = :value", token).orElse(null) : null;
			case OAuth2ParameterNames.CODE -> find("c.code_hash = :value", TokenHash.of(token)).orElse(null);
			case OAuth2ParameterNames.REFRESH_TOKEN -> find("c.refresh_hash = :value", TokenHash.of(token)).orElseGet(() -> endWhereSpent(token));
			default -> null;
		};
	}

	/** Either the assistant or somebody else has a copy, and nobody can tell which. */
	private @Nullable OAuth2Authorization endWhereSpent(String refreshToken) {
		ownTransaction.executeWithoutResult(_ -> jdbc.sql("""
				DELETE FROM identity.connection WHERE id = (SELECT connection_id FROM identity.spent_refresh_token WHERE hash = :hash)
				""")
				.param("hash", TokenHash.of(refreshToken))
				.update());
		return null;
	}

	private Optional<OAuth2Authorization> find(String condition, Object value) {
		return jdbc.sql(SELECT + "WHERE " + condition).param("value", value).query((row, _) -> authorization(row)).optional();
	}

	private static OAuth2Authorization authorization(ResultSet row) throws SQLException {
		var account = row.getString("account_id");
		var clientId = row.getString("client_id");
		var assistant = AssistantRights.of(row.getString("registration_id"), clientId, clientId, List.of(row.getString("redirect_uri")), instant(row, "created_at"));
		var authorization = OAuth2Authorization.withRegisteredClient(assistant)
				.id(row.getString("id"))
				.principalName(account)
				.authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
				.attribute(Principal.class.getName(), UsernamePasswordAuthenticationToken.authenticated(account, null, List.of()))
				.attribute(OAuth2AuthorizationRequest.class.getName(), request(row, assistant))
				.attribute(VERSION, row.getInt("version"));
		var state = row.getString("state");
		if (state != null) {
			return authorization.attribute(OAuth2ParameterNames.STATE, state).build();
		}
		authorization.authorizedScopes(Set.of(AssistantRights.SCOPE));
		var code = row.getString("code_hash");
		if (code != null) {
			boolean used = row.getBoolean("code_used");
			authorization.token(new OAuth2AuthorizationCode(HASHED + code, null, instant(row, "code_expires_at")),
					metadata -> metadata.put(OAuth2Authorization.Token.INVALIDATED_METADATA_NAME, used));
		}
		var access = row.getString("access_hash");
		if (access != null) {
			authorization.accessToken(new OAuth2AccessToken(OAuth2AccessToken.TokenType.BEARER, HASHED + access, null, instant(row, "access_expires_at"),
					Set.of(AssistantRights.SCOPE)));
		}
		var refresh = row.getString("refresh_hash");
		if (refresh != null) {
			var expiresAt = instant(row, "refresh_expires_at");
			authorization.refreshToken(new OAuth2RefreshToken(HASHED + refresh, null, expiresAt)).attribute(REFRESH, new Refresh(refresh, expiresAt));
		}
		return authorization.build();
	}

	private static OAuth2AuthorizationRequest request(ResultSet row, RegisteredClient assistant) throws SQLException {
		return OAuth2AuthorizationRequest.authorizationCode()
				.authorizationUri("/oauth2/authorize")
				.clientId(assistant.getClientId())
				.redirectUri(row.getString("redirect_uri"))
				.scope(AssistantRights.SCOPE)
				.state(row.getString("assistant_state"))
				.additionalParameters(Map.of(PkceParameterNames.CODE_CHALLENGE, row.getString("code_challenge"), PkceParameterNames.CODE_CHALLENGE_METHOD, "S256"))
				.build();
	}

	private static @Nullable String hash(OAuth2Authorization.@Nullable Token<? extends OAuth2Token> token) {
		if (token == null) {
			return null;
		}
		var value = token.getToken().getTokenValue();
		return value.startsWith(HASHED) ? value.substring(HASHED.length()) : TokenHash.of(value);
	}

	private static @Nullable OffsetDateTime expiry(OAuth2Authorization.@Nullable Token<? extends OAuth2Token> token) {
		return token == null ? null : token.getToken().getExpiresAt().atOffset(ZoneOffset.UTC);
	}

	private static Instant instant(ResultSet row, String column) throws SQLException {
		return row.getObject(column, OffsetDateTime.class).toInstant();
	}

	/** What was stored before this use. */
	private record Refresh(String hash, Instant expiresAt) {
	}
}
