package ch.gdevxy.gemumasuta.ruleset.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

import ch.gdevxy.gemumasuta.ruleset.adapter.out.resource.RealGames;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WebMvcTest(GameController.class)
@ComponentScan("ch.gdevxy.gemumasuta.ruleset")
@ActiveProfiles("test")
@WithMockUser("6f1c1f5e-3b0a-4b52-9d6c-0f6f3f1c2a11")
class GameControllerTest {

	@Autowired
	private MockMvcTester mvc;

	@Test
	void lists_the_games_without_the_guidance_meant_for_the_assistant() {
		assertThat(mvc.get().uri("/api/games")).hasStatusOk().bodyJson()
				.hasPathSatisfying("$[*].key", keys -> keys.assertThat().asArray().contains("draw-steel").containsExactlyElementsOf(RealGames.listed()))
				.hasPathSatisfying("$[0].sheet[0].fields[0].options", options -> options.assertThat().asArray().contains("Ork"))
				.hasPathSatisfying("$[1].turnOrder", order -> order.assertThat().isEqualTo("CALLED"))
				.hasPathSatisfying("$[0].words.player", word -> word.assertThat().isEqualTo("runner"))
				.hasPathSatisfying("$[0].battlefield.measure.unit", unit -> unit.assertThat().isEqualTo("m"))
				.hasPathSatisfying("$[?(@.key == 'draw-steel')].battlefield.areas[0].shape", shape -> shape.assertThat().asArray().containsExactly("AROUND"))
				.hasPathSatisfying("$[?(@.key == 'draw-steel')].offered", offered -> offered.assertThat().asArray().containsExactly(true))
				.doesNotHavePath("$[0].writingGuidance")
				.doesNotHavePath("$[0].paintingGuidance");
	}

	@Test
	void works_out_what_a_sheet_means_in_a_fight() {
		assertThat(combatProfile("shadowrun-6e")).hasStatusOk().bodyJson()
				.hasPathSatisfying("$.tracks[0].outAt", boxes -> boxes.assertThat().isEqualTo(10))
				.hasPathSatisfying("$.initiative.base", base -> base.assertThat().isEqualTo(6));
	}

	@Test
	void an_unsupported_game_is_not_found() {
		assertThat(combatProfile("chess")).hasStatus(HttpStatus.NOT_FOUND);
	}

	@Test
	void speaks_json_only() {
		assertThat(mvc.post().uri("/api/games/shadowrun-6e/combat-profile").with(csrf()).contentType(MediaType.APPLICATION_YAML).content("sheet: {body: 4}"))
				.hasStatus(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
		assertThat(mvc.get().uri("/api/games").accept(MediaType.APPLICATION_YAML)).hasStatus(HttpStatus.NOT_ACCEPTABLE);
	}

	private MvcTestResult combatProfile(String game) {
		return mvc.post().uri("/api/games/{key}/combat-profile", game).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content("{\"sheet\": {\"body\": \"4\"}}").exchange();
	}
}
