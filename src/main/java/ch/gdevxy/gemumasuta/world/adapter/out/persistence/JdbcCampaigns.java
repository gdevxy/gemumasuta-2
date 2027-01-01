package ch.gdevxy.gemumasuta.world.adapter.out.persistence;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.StaleVersionException;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Track;
import ch.gdevxy.gemumasuta.world.domain.Campaign;
import ch.gdevxy.gemumasuta.world.domain.CampaignCard;
import ch.gdevxy.gemumasuta.world.domain.CampaignDetails;
import ch.gdevxy.gemumasuta.world.domain.Campaigns;
import ch.gdevxy.gemumasuta.world.domain.Party;
import ch.gdevxy.gemumasuta.world.domain.Player;
import java.nio.charset.StandardCharsets;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcCampaigns implements Campaigns {

	private static final String BY_ID = "SELECT * FROM world.campaign WHERE id = :id AND gm_id = :gm";

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public List<CampaignCard> cards(GmId gm) {
		return jdbc.sql("""
				SELECT c.*, (SELECT count(*) FROM world.person p WHERE p.campaign_id = c.id) AS people
				FROM world.campaign c WHERE c.gm_id = :gm ORDER BY c.position DESC""")
				.param("gm", gm.value()).query((row, number) -> card(row)).list();
	}

	@Override
	public int count(GmId gm) {
		return jdbc.sql("SELECT count(*) FROM world.campaign WHERE gm_id = :gm")
				.param("gm", gm.value()).query(Integer.class).single();
	}

	@Override
	public Optional<Campaign> find(GmId gm, CampaignId id) {
		return find(BY_ID, gm, id);
	}

	@Override
	public Optional<Campaign> findToChange(GmId gm, CampaignId id) {
		return find(BY_ID + " FOR UPDATE", gm, id);
	}

	@Override
	public void add(Campaign campaign) {
		jdbc.sql("""
				INSERT INTO world.campaign (id, gm_id, game, version, content)
				VALUES (:id, :gm, :game, :version, :content)""")
				.param("id", campaign.id().value()).param("gm", campaign.gm().value())
				.param("game", campaign.game().value()).param("version", campaign.version())
				.param("content", json.write(StoredCampaign.of(campaign.details()))).update();
	}

	@Override
	public void update(Campaign campaign) {
		int updated = jdbc.sql("""
				UPDATE world.campaign SET version = :version, content = :content
				WHERE id = :id AND gm_id = :gm AND version = :version - 1""")
				.param("id", campaign.id().value()).param("gm", campaign.gm().value())
				.param("version", campaign.version())
				.param("content", json.write(StoredCampaign.of(campaign.details()))).update();
		if (updated == 0) {
			throw new StaleVersionException("This campaign");
		}
	}

	@Override
	public void updateQuietly(Campaign campaign) {
		jdbc.sql("UPDATE world.campaign SET content = :content WHERE id = :id AND gm_id = :gm")
				.param("id", campaign.id().value()).param("gm", campaign.gm().value())
				.param("content", json.write(StoredCampaign.of(campaign.details()))).update();
	}

	@Override
	public boolean pin(GmId gm, CampaignId id, boolean pinned) {
		return jdbc.sql("UPDATE world.campaign SET pinned = :pinned WHERE id = :id AND gm_id = :gm")
				.param("pinned", pinned).param("id", id.value()).param("gm", gm.value()).update() > 0;
	}

	@Override
	public void remove(Campaign campaign) {
		jdbc.sql("DELETE FROM world.campaign WHERE id = :id AND gm_id = :gm")
				.param("id", campaign.id().value()).param("gm", campaign.gm().value()).update();
	}

	@Override
	public Set<UUID> portraitsAmong(Collection<UUID> pictures) {
		return jdbc.sql("""
				SELECT portrait::uuid FROM world.campaign, jsonb_path_query(content, '$.party[*].portrait') AS found, LATERAL (SELECT found #>> '{}' AS portrait) AS text
				WHERE portrait = ANY (:pictures)""")
				.param("pictures", pictures.stream().map(UUID::toString).toArray(String[]::new)).query(UUID.class).set();
	}

	private Optional<Campaign> find(String sql, GmId gm, CampaignId id) {
		return jdbc.sql(sql).param("id", id.value()).param("gm", gm.value())
				.query((row, number) -> campaign(row)).optional();
	}

	private Campaign campaign(ResultSet row) throws SQLException {
		return new Campaign(id(row), new GmId(row.getObject("gm_id", UUID.class)), game(row),
				content(row).toDetails(id(row)), row.getLong("version"));
	}

	private CampaignCard card(ResultSet row) throws SQLException {
		var content = content(row);
		return new CampaignCard(id(row), game(row), content.language(), content.title(), content.premise(), row.getInt("people"),
				row.getBoolean("pinned"));
	}

	private StoredCampaign content(ResultSet row) throws SQLException {
		return json.read(row, "content", StoredCampaign.class);
	}

	private static CampaignId id(ResultSet row) throws SQLException {
		return new CampaignId(row.getObject("id", UUID.class));
	}

	private static GameKey game(ResultSet row) throws SQLException {
		return new GameKey(row.getString("game"));
	}

	/**
	 * @param players the names alone, as they were stored before players had a portrait. A version from then still reads them.
	 * @param party null in campaigns that nobody changed since then
	 */
	private record StoredCampaign(String title, String premise, String tone, List<String> players, List<StoredPlayer> party, Language language,
			List<Track> music) {

		StoredCampaign {
			title = Missing.asEmpty(title);
			premise = Missing.asEmpty(premise);
			tone = Missing.asEmpty(tone);
			players = Missing.asEmpty(players);
			music = Missing.asEmpty(music);
		}

		static StoredCampaign of(CampaignDetails details) {
			return new StoredCampaign(details.title(), details.premise(), details.tone(), details.party().names(),
					details.party().players().stream().map(player -> new StoredPlayer(player.id(), player.name(), player.portrait())).toList(), details.language(),
					details.music());
		}

		CampaignDetails toDetails(CampaignId campaign) {
			var known = party == null ? named(campaign) : party.stream().map(player -> new Player(player.id, Missing.asEmpty(player.name), player.portrait)).toList();
			return new CampaignDetails(title, premise, tone, new Party(known), language, music);
		}

		/** Their ids follow from their place, so that everybody has the same one until the campaign is stored again. */
		private List<Player> named(CampaignId campaign) {
			return IntStream.range(0, players.size()).mapToObj(place -> new Player(idOf(campaign, place), players.get(place), null)).toList();
		}

		private static UUID idOf(CampaignId campaign, int place) {
			return UUID.nameUUIDFromBytes("%s/players/%d".formatted(campaign.value(), place).getBytes(StandardCharsets.UTF_8));
		}
	}

	private record StoredPlayer(UUID id, String name, UUID portrait) {
	}
}
