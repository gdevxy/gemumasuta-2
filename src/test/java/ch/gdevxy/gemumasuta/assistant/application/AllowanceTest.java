package ch.gdevxy.gemumasuta.assistant.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.gdevxy.gemumasuta.assistant.domain.Assignment;
import ch.gdevxy.gemumasuta.assistant.domain.DailyLimitReachedException;
import ch.gdevxy.gemumasuta.assistant.domain.Effort;
import ch.gdevxy.gemumasuta.assistant.domain.TooMuchAtOnceException;
import ch.gdevxy.gemumasuta.assistant.domain.UsageLedger;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.Writers;
import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

class AllowanceTest {

	private static final GmId GM = new GmId(UUID.randomUUID());
	private static final int DAILY = 10;

	private final Purse ledger = new Purse();
	private final Script writer = new Script();
	private final Allowance allowance = new Allowance(writer, ledger, new AssistantSettings(DAILY, Duration.ZERO, Duration.ZERO, Duration.ZERO, 2));

	@Test
	void an_answer_costs_one_call_and_the_rest_of_the_reservation_comes_back() {
		writer.answers("yes");

		assertThat(ask(1)).isEqualTo("yes");
		assertThat(ledger.used).isEqualTo(1);
	}

	@Test
	void an_unusable_answer_is_asked_for_once_more_and_both_calls_count() {
		writer.answers(WriterUnavailableException.unusable(), "yes");

		assertThat(ask(1)).isEqualTo("yes");
		assertThat(ledger.used).isEqualTo(2);
	}

	@Test
	void nothing_is_asked_a_third_time_and_unusable_answers_stay_charged() {
		writer.answers(WriterUnavailableException.unusable(), WriterUnavailableException.unusable(), "never");

		assertThatThrownBy(() -> ask(1)).isInstanceOf(WriterUnavailableException.class);
		assertThat(ledger.used).isEqualTo(2);
	}

	@Test
	void an_answer_that_cannot_be_repaired_is_charged_like_any_other() {
		writer.answers("a", "b");

		assertThatThrownBy(() -> allowance.spend(GM, 1, pen -> pen.write(assignment(), answer -> {
			throw WriterUnavailableException.unusable();
		}))).isInstanceOf(WriterUnavailableException.class);
		assertThat(ledger.used).isEqualTo(2);
	}

	@Test
	void a_timeout_is_charged_and_not_repeated() {
		writer.answers(WriterUnavailableException.tooSlow(null), "never");

		assertThatThrownBy(() -> ask(1)).hasMessageContaining("too long");
		assertThat(ledger.used).isEqualTo(1);
	}

	@Test
	void a_refusal_is_free_and_not_repeated() {
		writer.answers(WriterUnavailableException.refused(AiProvider.GEMINI, null), "never");

		assertThatThrownBy(() -> ask(1)).isInstanceOf(WriterUnavailableException.class);
		assertThat(ledger.used).isZero();
	}

	@Test
	void a_busy_provider_is_asked_once_more_for_free() {
		writer.answers(WriterUnavailableException.busy(null), "yes");

		assertThat(ask(1)).isEqualTo("yes");
		assertThat(ledger.used).isEqualTo(1);
	}

	@Test
	void a_story_that_fails_halfway_keeps_its_price() {
		writer.answers("a", "b", WriterUnavailableException.tooSlow(null));

		assertThatThrownBy(() -> ask(4)).isInstanceOf(WriterUnavailableException.class);
		assertThat(ledger.used).isEqualTo(3);
	}

	@Test
	void work_that_could_cost_more_than_what_is_left_does_not_start() {
		assertThatThrownBy(() -> ask(6)).isInstanceOf(DailyLimitReachedException.class);
		assertThat(ledger.used).isZero();
	}

	@Test
	void what_is_left_is_the_number_of_answers_a_game_master_can_still_get() {
		int left = allowance.leftToday(GM);
		for (int i = 0; i < left; i++) {
			writer.answers("yes");
			ask(1);
		}

		assertThat(left).isEqualTo(DAILY - 1);
		assertThat(allowance.leftToday(GM)).isZero();
		assertThatThrownBy(() -> ask(1)).isInstanceOf(DailyLimitReachedException.class);
	}

	@Test
	void work_goes_on_without_what_it_can_do_without_when_the_day_is_nearly_used_up() {
		ledger.used = DAILY - 3;
		writer.answers("hint", "yes");
		assertThat(helped()).isEqualTo("hint yes");
		assertThat(ledger.used).isEqualTo(DAILY - 1);

		ledger.used = DAILY - 2;
		writer.answers("yes");
		assertThat(helped()).isEqualTo("nothing yes");
		assertThat(ledger.used).isEqualTo(DAILY - 1);
		assertThatThrownBy(this::helped).isInstanceOf(DailyLimitReachedException.class);
	}

	@Test
	void every_answer_promised_for_today_can_be_had_with_help() {
		int left = allowance.leftToday(GM);
		int had = 0;
		while (allowance.leftToday(GM) > 0) {
			writer.answers.clear();
			writer.answers("hint", "yes", "spare");
			assertThat(helped()).isNotBlank();
			had++;
		}

		assertThat(had).isBetween(left / 2, left);
	}

	@Test
	void nothing_is_repeated_beyond_what_was_reserved() {
		ledger.used = DAILY - 2;
		writer.answers("words", WriterUnavailableException.unusable(), "too much");

		assertThatThrownBy(() -> allowance.spend(GM, 1, 2, pen -> pen.writeOnce(assignment(), word -> word) + pen.write(assignment(), answer -> answer)))
				.isInstanceOf(WriterUnavailableException.class);
		assertThat(ledger.used).isEqualTo(DAILY);
	}

	private String helped() {
		return allowance.spend(GM, 1, 1, pen -> pen.tryOnce(assignment(), hint -> hint).orElse("nothing") + " " + pen.write(assignment(), answer -> answer));
	}

	@Test
	void one_client_serves_the_whole_piece_of_work_and_is_closed() {
		writer.answers("a", WriterUnavailableException.unusable(), "b", "c");

		assertThat(ask(3)).isEqualTo("c");

		assertThat(writer.opened).isEqualTo(1);
		assertThat(writer.closed).isEqualTo(1);
	}

	@ParameterizedTest
	@MethodSource("endings")
	void it_is_closed_when_the_work_fails(Supplier<RuntimeException> ending) {
		assertThatThrownBy(() -> allowance.spend(GM, 1, pen -> {
			assertThat(writer.closed).isZero();
			throw ending.get();
		})).isInstanceOf(RuntimeException.class);

		assertThat(writer.closed).isEqualTo(1);
	}

	@Test
	void it_is_closed_when_the_day_is_used_up() {
		ledger.used = DAILY;

		assertThatThrownBy(() -> ask(1)).isInstanceOf(DailyLimitReachedException.class);

		assertThat(writer.closed).isEqualTo(writer.opened);
	}

	@Test
	void without_a_key_nothing_is_counted() {
		writer.missing = true;

		for (int i = 0; i < 3; i++) {
			assertThatThrownBy(() -> ask(1)).hasMessage("Add an AI key to have things written for you. Everything else works without it.");
		}
		assertThat(ledger.used).isZero();
	}

	@Test
	void a_third_request_at_the_same_time_has_to_wait() {
		allowance.spend(GM, 1, first -> allowance.spend(GM, 1, second -> {
			assertThatThrownBy(() -> ask(1)).isInstanceOf(TooMuchAtOnceException.class);
			assertThat(writer.opened).isEqualTo(2);
			writer.answers("somebody else");
			assertThat(allowance.<String>spend(new GmId(UUID.randomUUID()), 1, pen -> pen.write(assignment(), answer -> answer))).isEqualTo("somebody else");
			return null;
		}));
	}

	static List<Supplier<RuntimeException>> endings() {
		return List.of(WriterUnavailableException::unusable, () -> WriterUnavailableException.refused(AiProvider.GEMINI, null),
				() -> WriterUnavailableException.tooSlow(null), () -> new IllegalStateException("bug"));
	}

	@ParameterizedTest
	@MethodSource("endings")
	void a_place_is_free_again_however_the_work_ended(Supplier<RuntimeException> ending) {
		for (int i = 0; i < 3; i++) {
			assertThatThrownBy(() -> allowance.spend(GM, 1, pen -> {
				throw ending.get();
			})).isNotInstanceOf(TooMuchAtOnceException.class);
		}
	}

	@Test
	void a_place_is_free_again_when_the_ledger_fails_or_the_day_is_used_up() {
		ledger.broken = true;
		for (int i = 0; i < 3; i++) {
			assertThatThrownBy(() -> ask(1)).hasMessage("no database");
		}
		ledger.broken = false;
		ledger.used = DAILY;
		for (int i = 0; i < 3; i++) {
			assertThatThrownBy(() -> ask(1)).isInstanceOf(DailyLimitReachedException.class);
		}
	}

	private String ask(int calls) {
		return allowance.spend(GM, calls, pen -> {
			String last = null;
			for (int i = 0; i < calls; i++) {
				last = pen.write(assignment(), answer -> answer);
			}
			return last;
		});
	}

	private static Assignment<String> assignment() {
		return new Assignment<>(String.class, Effort.QUICK, 100, "", "");
	}

	private static class Script implements Writers, Writer {

		private int opened;
		private int closed;
		private boolean missing;
		private final Deque<Object> answers = new ArrayDeque<>();

		void answers(Object... next) {
			answers.addAll(Arrays.asList(next));
		}

		@Override
		public boolean available(GmId gm) {
			return !missing;
		}

		@Override
		public Optional<Writer> of(GmId gm) {
			if (missing) {
				return Optional.empty();
			}
			opened++;
			return Optional.of(this);
		}

		@Override
		public void close() {
			closed++;
		}

		@Override
		public <T> T write(Assignment<T> assignment) {
			Object next = answers.remove();
			if (next instanceof RuntimeException failure) {
				throw failure;
			}
			return assignment.answer().cast(next);
		}
	}

	private static class Purse implements UsageLedger {

		private int used;
		private boolean broken;

		@Override
		public int usedToday(GmId gm) {
			return used;
		}

		@Override
		public Optional<LocalDate> take(GmId gm, int calls, int limit) {
			if (broken) {
				throw new IllegalStateException("no database");
			}
			if (used + calls > limit) {
				return Optional.empty();
			}
			used += calls;
			return Optional.of(LocalDate.EPOCH);
		}

		@Override
		public void giveBack(GmId gm, LocalDate day, int calls) {
			used -= calls;
		}

		@Override
		public void forget(GmId gm) {
			used = 0;
		}
	}
}
