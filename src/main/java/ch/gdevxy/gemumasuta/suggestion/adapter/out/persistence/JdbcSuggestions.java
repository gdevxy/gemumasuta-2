package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.suggestion.domain.Delivery;
import ch.gdevxy.gemumasuta.suggestion.domain.Kind;
import ch.gdevxy.gemumasuta.suggestion.domain.Load;
import ch.gdevxy.gemumasuta.suggestion.domain.Meant;
import ch.gdevxy.gemumasuta.suggestion.domain.Parcel;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestion;
import ch.gdevxy.gemumasuta.suggestion.domain.SuggestionId;
import ch.gdevxy.gemumasuta.suggestion.domain.Suggestions;
import ch.gdevxy.gemumasuta.suggestion.domain.Summary;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcSuggestions implements Suggestions {

	private static final String BY_ID = "SELECT * FROM suggestion.waiting WHERE id = :id AND owner_id = :owner";

	private final JdbcClient jdbc;
	private final JsonColumns json;
	private final Fingerprints fingerprints;

	@Override
	public void reserve(GmId gm) {
		reserve("suggestion.owner " + gm.value());
	}

	@Override
	public void reserve(CampaignId campaign) {
		reserve("suggestion.campaign " + campaign.value());
	}

	/** Leaves the texts out: they are long, and one that cannot be read must not hide the others. */
	@Override
	public List<Summary> summaries(GmId gm) {
		return jdbc.sql("""
				SELECT id, kind, game, content ->> 'language' AS language, campaign_id, title, assistant, arrived_at, names, people, secrets, scenes, changes, about
				FROM suggestion.waiting WHERE owner_id = :owner ORDER BY arrived_at DESC, id""")
				.param("owner", gm.value()).query(JdbcSuggestions::summary).list();
	}

	@Override
	public Load load(GmId gm) {
		return jdbc.sql("SELECT count(*) AS suggestions, coalesce(sum(length), 0) AS length FROM suggestion.waiting WHERE owner_id = :owner")
				.param("owner", gm.value()).query((row, _) -> new Load(row.getInt("suggestions"), row.getLong("length"))).single();
	}

	@Override
	public Optional<Suggestion> find(GmId gm, SuggestionId id) {
		return one(BY_ID, gm, id);
	}

	@Override
	public Optional<Suggestion> lock(GmId gm, SuggestionId id) {
		return one(BY_ID + " FOR UPDATE", gm, id);
	}

	@Override
	public Optional<Suggestion> findSame(GmId gm, Meant meant, Delivery delivery) {
		return jdbc.sql("SELECT * FROM suggestion.waiting WHERE owner_id = :owner AND fingerprint = :fingerprint")
				.param("owner", gm.value()).param("fingerprint", fingerprints.of(meant, delivery)).query(this::read).optional();
	}

	@Override
	public void add(Suggestion suggestion, Meant meant, Delivery delivery) {
		withContents(suggestion, """
				INSERT INTO suggestion.waiting (id, owner_id, campaign_id, session_id, kind, game, title, assistant, arrived_at, fingerprint,
					content, names, people, secrets, scenes, changes, about, length, version)
				VALUES (:id, :owner, :campaign, :session, :kind, :game, :title, :assistant, :at, :fingerprint,
					:content, :names, :people, :secrets, :scenes, :changes, :about, :length, :version)""")
				.param("changes", suggestion.contents().changes().size()).param("about", suggestion.about().toArray(String[]::new))
				.param("campaign", suggestion.campaign() == null ? null : suggestion.campaign().value())
				.param("session", suggestion.session() == null ? null : suggestion.session().value())
				.param("kind", suggestion.kind().name()).param("game", suggestion.game().value()).param("title", suggestion.title())
				.param("assistant", suggestion.from()).param("at", suggestion.at().atOffset(ZoneOffset.UTC))
				.param("fingerprint", fingerprints.of(meant, delivery))
				.update();
	}

	@Override
	public boolean wasAdded(Suggestion suggestion, Parcel addition) {
		return jdbc.sql("SELECT :addition = ANY (additions) FROM suggestion.waiting WHERE id = :id AND owner_id = :owner")
				.param("addition", fingerprints.of(addition)).param("id", suggestion.id().value()).param("owner", suggestion.gm().value())
				.query(Boolean.class).single();
	}

	@Override
	public void update(Suggestion suggestion, Parcel addition) {
		withContents(suggestion, """
				UPDATE suggestion.waiting SET content = :content, names = :names, people = :people, secrets = :secrets, scenes = :scenes,
					length = :length, version = :version, additions = array_append(additions, CAST(:addition AS TEXT))
				WHERE id = :id AND owner_id = :owner""")
				.param("addition", fingerprints.of(addition))
				.update();
	}

	@Override
	public boolean remove(GmId gm, SuggestionId id) {
		return jdbc.sql("DELETE FROM suggestion.waiting WHERE id = :id AND owner_id = :owner")
				.param("id", id.value()).param("owner", gm.value()).update() == 1;
	}

	@Override
	public void removeAll(GmId gm) {
		removeAll("owner_id", gm.value());
	}

	@Override
	public void removeAll(CampaignId campaign) {
		removeAll("campaign_id", campaign.value());
	}

	@Override
	public void removeAll(SessionId session) {
		removeAll("session_id", session.value());
	}

	/** Always in the same order, because an account, its stories and its sessions are removed at the same time. */
	private void removeAll(String column, UUID value) {
		jdbc.sql("DELETE FROM suggestion.waiting WHERE id IN (SELECT id FROM suggestion.waiting WHERE %s = :value ORDER BY id FOR UPDATE)".formatted(column))
				.param("value", value).update();
	}

	private void reserve(String what) {
		jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended(:what, 0))").param("what", what).query((_, _) -> true).single();
	}

	private Optional<Suggestion> one(String sql, GmId gm, SuggestionId id) {
		return jdbc.sql(sql).param("id", id.value()).param("owner", gm.value()).query(this::read).optional();
	}

	private JdbcClient.StatementSpec withContents(Suggestion suggestion, String sql) {
		var contents = suggestion.contents();
		return jdbc.sql(sql).param("id", suggestion.id().value()).param("owner", suggestion.gm().value())
				.param("content", json.write(StoredContents.of(contents, suggestion.names(), suggestion.language())))
				.param("names", suggestion.names().keySet().toArray(String[]::new))
				.param("people", contents.people().size()).param("secrets", contents.secrets().size()).param("scenes", contents.scenes().size())
				.param("length", suggestion.length()).param("version", suggestion.version());
	}

	private Suggestion read(ResultSet row, int index) throws SQLException {
		var stored = json.read(row, "content", StoredContents.class);
		var session = row.getObject("session_id", UUID.class);
		return new Suggestion(id(row), new GmId(row.getObject("owner_id", UUID.class)), kind(row), game(row), stored.language(), campaign(row),
				session == null ? null : new SessionId(session), stored.toContents(), stored.names(), row.getString("assistant"), at(row),
				row.getLong("version"));
	}

	private static Summary summary(ResultSet row, int index) throws SQLException {
		return new Summary(id(row), kind(row), game(row), language(row), campaign(row), row.getString("title"), row.getString("assistant"), at(row),
				List.of((String[]) row.getArray("names").getArray()), row.getInt("people"), row.getInt("secrets"), row.getInt("scenes"),
				row.getInt("changes"), List.of((String[]) row.getArray("about").getArray()));
	}

	private static SuggestionId id(ResultSet row) throws SQLException {
		return new SuggestionId(row.getObject("id", UUID.class));
	}

	private static Kind kind(ResultSet row) throws SQLException {
		return Kind.valueOf(row.getString("kind"));
	}

	private static GameKey game(ResultSet row) throws SQLException {
		return new GameKey(row.getString("game"));
	}

	private static Language language(ResultSet row) throws SQLException {
		var language = row.getString("language");
		return language == null ? null : Language.of(language);
	}

	private static CampaignId campaign(ResultSet row) throws SQLException {
		var campaign = row.getObject("campaign_id", UUID.class);
		return campaign == null ? null : new CampaignId(campaign);
	}

	private static Instant at(ResultSet row) throws SQLException {
		return row.getObject("arrived_at", OffsetDateTime.class).toInstant();
	}
}
