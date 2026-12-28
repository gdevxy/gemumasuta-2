package ch.gdevxy.gemumasuta.play.application;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import ch.gdevxy.gemumasuta.play.domain.Evening;
import ch.gdevxy.gemumasuta.play.domain.EveningRepository;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class DiaryTest {

	private static final Instant TONIGHT = Instant.parse("2026-12-28T20:15:00Z");

	@Test
	void an_evening_is_noted_with_the_moment_it_was_played() {
		var evenings = mock(EveningRepository.class);
		var evening = Evening.begin(new GmId(UUID.randomUUID()), CampaignId.random(), SessionId.random());

		new Diary(evenings, Clock.fixed(TONIGHT, ZoneOffset.UTC)).played(evening);

		verify(evenings).notePlayed(evening, TONIGHT);
	}
}
