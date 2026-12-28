package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.EveningRepository;
import java.time.Clock;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/** Takes note of when a game master played. A change that somebody else caused is not written down here. */
@Component
class Diary {

	private final EveningRepository evenings;
	private final Clock clock;

	@Autowired
	Diary(EveningRepository evenings) {
		this(evenings, Clock.systemUTC());
	}

	Diary(EveningRepository evenings, Clock clock) {
		this.evenings = evenings;
		this.clock = clock;
	}

	void played(Evening evening) {
		evenings.notePlayed(evening, clock.instant());
	}
}
