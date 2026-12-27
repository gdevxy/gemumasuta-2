package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Writers;
import ch.gdevxy.gemumasuta.shared.GmId;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class Availability {

	private final Writers writers;
	private final Allowance allowance;

	public boolean available(GmId gm) {
		return writers.available(gm);
	}

	public int leftToday(GmId gm) {
		return allowance.leftToday(gm);
	}
}
