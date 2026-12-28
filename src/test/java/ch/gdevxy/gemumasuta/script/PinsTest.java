package ch.gdevxy.gemumasuta.script;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.bookshelf.BookRemoved;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.illustration.PicturesOfPlaces;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.Worlds;
import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.Scenario;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@ApplicationModuleTest(extraIncludes = "shared")
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@ActiveProfiles("test")
class PinsTest {

	private static final int PAGES = 100;

	@MockitoBean
	Worlds worlds;
	@MockitoBean
	Bookshelf bookshelf;
	@MockitoBean
	PicturesOfPlaces pictures;
	@Autowired
	MockMvcTester mvc;
	@Autowired
	JdbcClient jdbc;

	private GmId gm;
	private GmId stranger;
	private CampaignId campaign;
	private UUID book;

	@BeforeEach
	void a_story_and_a_book() {
		gm = new GmId(UUID.randomUUID());
		stranger = new GmId(UUID.randomUUID());
		campaign = new CampaignId(UUID.randomUUID());
		book = UUID.randomUUID();
		doThrow(new NotFoundException("Campaign")).when(worlds).view(stranger, campaign);
		when(bookshelf.find(any(), anyList())).thenAnswer(call -> call.getArgument(0).equals(gm)
				? call.<List<Place>>getArgument(1).stream().filter(place -> place.book().equals(book) && place.page() <= PAGES)
						.map(place -> new PageRef(book, "Kettles", place.page(), "p" + place.page())).toList()
				: List.of());
	}

	@Test
	void pages_stay_in_the_order_they_were_pinned() throws Exception {
		pin(gm, 9, "Whistling");
		var pinned = pin(gm, 3, "Mending");

		assertThat(this.<List<String>>field(pinned, "$[*].title")).containsExactly("Whistling", "Mending");
		assertThat(this.<String>field(pinned, "$[0].printed")).isEqualTo("p9");
		assertThat(this.<String>field(pinned, "$[0].book")).isEqualTo("Kettles");
	}

	@Test
	void the_same_page_again_only_changes_its_title() throws Exception {
		pin(gm, 9, "Whistling");
		pin(gm, 3, "Mending");

		assertThat(this.<List<String>>field(pin(gm, 9, "Loud whistling"), "$[*].title")).containsExactly("Loud whistling", "Mending");
	}

	@Test
	void a_pin_can_be_taken_away() throws Exception {
		String id = field(pin(gm, 9, "Whistling"), "$[0].id");

		assertThat(this.<List<Object>>field(ask(gm, HttpMethod.DELETE, "/" + id, null), "$")).isEmpty();
		assertThat(ask(gm, HttpMethod.DELETE, "/" + id, null)).hasStatus(HttpStatus.NOT_FOUND);
	}

	@Test
	void only_pages_that_exist_have_a_pin_and_only_with_a_title() {
		assertThat(pin(gm, PAGES + 1, "Nowhere")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(pin(gm, 1, " ")).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(pin(gm, 1, "x".repeat(161))).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
	}

	@Test
	void a_story_keeps_sixty_pages_at_hand() {
		IntStream.rangeClosed(1, 60).forEach(page -> assertThat(pin(gm, page, "Page")).hasStatusOk());

		assertThat(pin(gm, 61, "Too many")).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
		assertThat(pin(gm, 60, "Known already")).hasStatusOk();
	}

	@Test
	void a_stranger_sees_and_changes_nothing() throws Exception {
		String id = field(pin(gm, 9, "Whistling"), "$[0].id");

		assertThat(ask(stranger, HttpMethod.GET, "", null)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(pin(stranger, 9, "Mine")).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(ask(stranger, HttpMethod.DELETE, "/" + id, null)).hasStatus(HttpStatus.NOT_FOUND);
		assertThat(this.<List<Object>>field(ask(gm, HttpMethod.GET, "", null), "$")).hasSize(1);
	}

	@Test
	void pins_go_with_their_story(Scenario scenario) {
		pin(gm, 9, "Whistling");

		scenario.publish(new CampaignRemoved(campaign)).andWaitForStateChange(this::count, count -> count == 0).andVerify(count -> assertThat(count).isZero());
	}

	@Test
	void pins_go_with_the_account(Scenario scenario) {
		pin(gm, 9, "Whistling");

		scenario.publish(new AccountRemoved(gm)).andWaitForStateChange(this::count, count -> count == 0).andVerify(count -> assertThat(count).isZero());
	}

	@Test
	void pins_go_with_their_book(Scenario scenario) {
		pin(gm, 9, "Whistling");

		scenario.publish(new BookRemoved(book)).andWaitForStateChange(this::count, count -> count == 0).andVerify(count -> assertThat(count).isZero());
	}

	private Integer count() {
		return jdbc.sql("SELECT count(*) FROM script.pin WHERE campaign_id = :campaign").param("campaign", campaign.value()).query(Integer.class).single();
	}

	private MvcTestResult pin(GmId who, int page, String title) {
		return ask(who, HttpMethod.POST, "", "{\"bookId\": \"%s\", \"page\": %d, \"title\": \"%s\"}".formatted(book, page, title));
	}

	private MvcTestResult ask(GmId who, HttpMethod method, String path, String json) {
		var request = mvc.method(method).uri("/api/campaigns/" + campaign.value() + "/pins" + path).with(user(who.value().toString())).with(csrf());
		return (json == null ? request : request.contentType(MediaType.APPLICATION_JSON).content(json)).exchange();
	}

	private <T> T field(MvcTestResult result, String path) throws Exception {
		return JsonPath.read(result.getResponse().getContentAsString(), path);
	}
}
