package ch.gdevxy.gemumasuta.illustration.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doThrow;

import ch.gdevxy.gemumasuta.illustration.IllustrationTest;
import ch.gdevxy.gemumasuta.illustration.domain.ImageFormat;
import ch.gdevxy.gemumasuta.illustration.domain.PictureFiles;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter.Painting;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainters;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.AccountRemoved;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.CampaignRemoved;
import ch.gdevxy.gemumasuta.world.PersonRemoved;
import ch.gdevxy.gemumasuta.world.PlayerRemoved;
import ch.gdevxy.gemumasuta.world.Worlds;
import java.time.Duration;
import java.time.Instant;
import java.util.Queue;
import java.util.UUID;
import java.util.concurrent.ConcurrentLinkedQueue;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.modulith.test.Scenario;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Whatever fails, and wherever the program ends: a picture nobody has any more is not shown, and its file goes in the end. */
@IllustrationTest
@TestInstance(TestInstance.Lifecycle.PER_METHOD)
class PictureRemovalTest {

	private static final Painting PAINTING = new Painting(new byte[] {1, 2, 3}, ImageFormat.PNG);
	private static final Duration LATER = Duration.ofHours(2);

	@Autowired
	Gallery gallery;
	@Autowired
	DataSource dataSource;
	@MockitoSpyBean
	PictureFiles files;
	@MockitoBean
	Worlds worlds;
	@MockitoBean
	Rulesets rulesets;
	@MockitoBean
	PortraitPainters painters;

	private final GmId gm = new GmId(UUID.randomUUID());
	private final CampaignId campaign = CampaignId.random();
	private final UUID person = UUID.randomUUID();

	@Test
	void a_file_that_cannot_be_removed_is_removed_later_and_not_shown_until_then() {
		var picture = hang();
		doThrow(new IllegalStateException("storage")).when(files).delete(any());

		gallery.clear(gm);

		assertNotShown(picture);
		assertThat(files.read(picture)).isPresent();
		gallery.clearDiscarded(Instant.now().plus(LATER));
		assertThat(files.read(picture)).isPresent();

		doCallRealMethod().when(files).delete(any());
		gallery.clearDiscarded(Instant.now().plus(LATER));

		assertThat(files.read(picture)).isEmpty();
	}

	@Test
	void one_file_that_cannot_be_removed_does_not_keep_the_others() {
		var stuck = hang();
		var other = hang();
		doThrow(new IllegalStateException("storage")).when(files).delete(any());
		gallery.clear(gm);
		doCallRealMethod().when(files).delete(any());
		doThrow(new IllegalStateException("storage")).when(files).delete(stuck);

		gallery.clearDiscarded(Instant.now());

		assertThat(files.read(stuck)).isPresent();
		assertThat(files.read(other)).isEmpty();
	}

	@Test
	void a_file_that_arrives_after_its_picture_went_goes_even_when_the_program_ends_there() {
		var arrived = new ConcurrentLinkedQueue<UUID>();
		doAnswer(call -> {
			gallery.clear(gm);
			call.callRealMethod();
			arrived.add(call.getArgument(0));
			throw new ProgramEnds();
		}).when(files).write(any(), any());
		assertThatThrownBy(this::hang).isInstanceOf(ProgramEnds.class);
		var picture = arrived.element();
		assertThat(files.read(picture)).isPresent();

		gallery.clearDiscarded(Instant.now());
		assertThat(files.read(picture)).isEmpty();
	}

	@Test
	void a_file_that_never_arrived_in_full_goes_when_the_storage_answers_again() {
		var arrived = new ConcurrentLinkedQueue<UUID>();
		doAnswer(call -> {
			call.callRealMethod();
			arrived.add(call.getArgument(0));
			throw new IllegalStateException("no answer");
		}).when(files).write(any(), any());
		doThrow(new IllegalStateException("storage")).when(files).delete(any());
		assertThatThrownBy(this::hang).hasMessage("no answer");
		assertNotShown(arrived.element());

		doCallRealMethod().when(files).delete(any());
		gallery.clearDiscarded(Instant.now());

		assertThat(files.read(arrived.element())).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(strings = {"account", "campaign", "person", "player"})
	void no_connection_is_held_while_the_storage_works(String gone, Scenario scenario) {
		Queue<Boolean> held = new ConcurrentLinkedQueue<>();
		var picture = hang();
		doAnswer(call -> {
			held.add(TransactionSynchronizationManager.hasResource(dataSource));
			return call.callRealMethod();
		}).when(files).delete(any());

		scenario.publish(switch (gone) {
			case "account" -> new AccountRemoved(gm);
			case "campaign" -> new CampaignRemoved(campaign);
			case "player" -> new PlayerRemoved(campaign, person);
			default -> new PersonRemoved(campaign, person);
		}).andWaitForStateChange(() -> files.read(picture).isEmpty(), isGone -> isGone).andVerify(isGone -> assertThat(isGone).isTrue());

		assertThat(held).containsOnly(false);
		assertNotShown(picture);
	}

	private UUID hang() {
		return gallery.hang(gm, campaign, person, PAINTING).id();
	}

	private void assertNotShown(UUID picture) {
		assertThatExceptionOfType(NotFoundException.class).isThrownBy(() -> gallery.show(picture));
	}

	private static class ProgramEnds extends Error {
	}
}
