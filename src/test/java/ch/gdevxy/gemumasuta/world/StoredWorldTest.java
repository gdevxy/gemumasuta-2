package ch.gdevxy.gemumasuta.world;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.ruleset.GameKeys;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.WorldView.PlayerView;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Rows as they were once written. The samples are fixed: what was stored must stay readable. */
@WorldIntegrationTest
class StoredWorldTest {

	private static final String FULL_PERSON = """
			{"name": "Marta", "role": "Bartender", "group": true, "wants": "Sleep", "fears": "Her brother",
			 "look": "Grey coat", "voice": "Low", "hello": "You again.",
			 "ask": [{"topic": "The job", "say": "Ask somebody else.", "how": "Not looking up"}],
			 "push": [{"topic": "Threats", "say": "Put it away.", "how": "Kindly"}], "never": "That she knew",
			 "sheet": {"body": "4"}, "skills": [{"name": "Athletics", "level": "9"}], "attacks": [{"name": "Bottle", "effect": "3 stun"}], "gear": "Keys",
			 "portrait": "0d9d6a5e-52b5-4c67-9b43-2f5f7d1f6a01"}""";

	@Autowired
	private Worlds worlds;
	@Autowired
	private JdbcClient jdbc;

	private GmId gm;
	private CampaignId campaign;

	@BeforeEach
	void start_with_nobody() {
		gm = new GmId(UUID.randomUUID());
		campaign = CampaignId.random();
	}

	@Test
	void everything_that_was_stored_is_read() {
		storeCampaign("{\"title\": \"Wet Neon\", \"premise\": \"A quiet job\", \"tone\": \"Tired\", \"players\": [\"Ana\"], "
				+ "\"music\": [{\"id\": \"0d9d6a5e-52b5-4c67-9b43-2f5f7d1f6a01\", \"title\": \"Rain\", \"by\": \"\", \"why\": \"\", \"during\": \"SCENE\"}]}");
		store("person", FULL_PERSON);
		store("secret", "{\"text\": \"The well is dry.\"}");
		store("fact", "{\"text\": \"It rained.\", \"origin\": \"INVENTED\"}");

		var world = worlds.view(gm, campaign);

		assertThat(world.campaign().players()).containsExactly("Ana");
		assertThat(world.campaign().music()).extracting(Track::title).containsExactly("Rain");
		assertThat(world.people()).singleElement().satisfies(marta -> {
			assertThat(marta.group()).isTrue();
			assertThat(marta.ask()).containsExactly(new Line("The job", "Ask somebody else.", "Not looking up"));
			assertThat(marta.push()).containsExactly(new Line("Threats", "Put it away.", "Kindly"));
			assertThat(marta.sheet()).isEqualTo(Map.of("body", "4"));
			assertThat(marta.skills()).containsExactly(new Skill("Athletics", "9"));
			assertThat(marta.attacks()).containsExactly(new Attack("Bottle", "3 stun"));
			assertThat(marta.portraitId()).hasToString("0d9d6a5e-52b5-4c67-9b43-2f5f7d1f6a01");
		});
		assertThat(world.secrets()).extracting("text").containsExactly("The well is dry.");
		assertThat(world.facts()).extracting("origin").containsExactly(Origin.INVENTED);
	}

	@Test
	void players_stored_as_names_have_the_same_id_every_time_and_keep_it_once_stored_again() {
		storeCampaign("{\"title\": \"Wet Neon\", \"players\": [\"Ana\", \"Bo\", \"Ana\"]}");
		var read = worlds.view(gm, campaign).campaign();
		assertThat(read.players()).containsExactly("Ana", "Bo", "Ana");
		assertThat(read.party()).extracting(PlayerView::id).doesNotContainNull().doesNotHaveDuplicates();
		assertThat(worlds.view(gm, campaign).campaign()).isEqualTo(read);

		var portrait = UUID.randomUUID();
		var bo = read.party().get(1);
		assertThat(worlds.givePlayerPortrait(gm, campaign, bo.id(), portrait)).isEmpty();
		worlds.revise(gm, campaign, "Dry Neon", "", "", read.version());

		assertThat(worlds.view(gm, campaign).campaign().party())
				.containsExactly(read.party().getFirst(), new PlayerView(bo.id(), "Bo", portrait), read.party().getLast());
	}

	@Test
	void the_same_place_in_another_campaign_is_somebody_else() {
		storeCampaign("{\"players\": [\"Ana\"]}");
		var ana = worlds.view(gm, campaign).campaign().party().getFirst();
		campaign = CampaignId.random();
		storeCampaign("{\"players\": [\"Ana\"]}");

		assertThat(worlds.view(gm, campaign).campaign().party().getFirst().id()).isNotEqualTo(ana.id());
	}

	@Test
	void names_are_still_stored_where_the_version_before_reads_them() {
		campaign = worlds.create(gm, new NewWorld(GameKeys.SHADOWRUN, null, "Wet Neon", "", "", List.of("Ana", "Bo"), List.of(), List.of()));

		assertThat(jdbc.sql("SELECT jsonb_array_elements_text(content -> 'players') FROM world.campaign WHERE id = :id")
				.param("id", campaign.value()).query(String.class).list()).containsExactly("Ana", "Bo");
	}

	@Test
	void missing_fields_and_lists_are_read_as_empty() {
		storeCampaign("{}");
		store("person", "{}");
		store("person", "{\"name\": \"Bo\", \"ask\": [{\"say\": \"No.\"}], \"push\": null, \"attacks\": [{}]}");
		store("secret", "{}");
		store("fact", "{}");

		var world = worlds.view(gm, campaign);

		assertThat(world.campaign().title()).isEmpty();
		assertThat(world.campaign().language()).isNull();
		assertThat(worlds.stories(gm).getFirst().language()).isNull();
		assertThat(world.campaign().players()).isEmpty();
		assertThat(world.campaign().music()).isEmpty();
		assertThat(world.people().getFirst()).satisfies(nobody -> {
			assertThat(List.of(nobody.name(), nobody.role(), nobody.wants(), nobody.fears(), nobody.look(),
					nobody.voice(), nobody.hello(), nobody.never(), nobody.gear())).containsOnly("");
			assertThat(nobody.group()).isFalse();
			assertThat(nobody.ask()).isEmpty();
			assertThat(nobody.sheet()).isEmpty();
			assertThat(nobody.portraitId()).isNull();
		});
		assertThat(world.people().getLast()).satisfies(bo -> {
			assertThat(bo.ask()).containsExactly(new Line("", "No.", ""));
			assertThat(bo.push()).isEmpty();
			assertThat(bo.skills()).isEmpty();
			assertThat(bo.attacks()).containsExactly(new Attack("", ""));
		});
		assertThat(world.secrets()).extracting("text").containsExactly("");
		assertThat(world.facts()).extracting("origin").containsExactly(Origin.WRITTEN);
	}

	@Test
	void what_was_written_under_more_generous_limits_stays_readable() {
		var epic = "x".repeat(100_000);
		storeCampaign("{\"title\": \"%s\", \"premise\": \"%s\"}".formatted(epic, epic));
		store("person", "{\"name\": \"%s\", \"wants\": \"%s\"}".formatted(epic, epic));
		store("secret", "{\"text\": \"%s\"}".formatted(epic));
		store("fact", "{\"text\": \"%s\", \"origin\": \"FOLLOWS\"}".formatted(epic));

		var world = worlds.view(gm, campaign);

		assertThat(world.campaign().title()).isEqualTo(epic);
		assertThat(world.people()).extracting("wants").containsExactly(epic);
		assertThat(world.secrets()).extracting("text").containsExactly(epic);
		assertThat(world.facts()).extracting("text").containsExactly(epic);
	}

	private void storeCampaign(String content) {
		jdbc.sql("""
				INSERT INTO world.campaign (id, gm_id, game, version, content)
				VALUES (:id, :gm, 'shadowrun-6e', 0, :content::jsonb)""")
				.param("id", campaign.value()).param("gm", gm.value()).param("content", content).update();
	}

	private void store(String table, String content) {
		jdbc.sql("INSERT INTO world." + table
				+ " (id, campaign_id, gm_id, content) VALUES (:id, :campaign, :gm, :content::jsonb)")
				.param("id", UUID.randomUUID()).param("campaign", campaign.value()).param("gm", gm.value())
				.param("content", content).update();
	}
}
