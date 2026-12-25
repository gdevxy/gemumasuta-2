package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.shared.GmId;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class Availability {

	private final Writer writer;
	private final Allowance allowance;

	public boolean available() {
		return writer.available();
	}

	public int leftToday(GmId gm) {
		return allowance.leftToday(gm);
	}
}
