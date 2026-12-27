package ch.gdevxy.gemumasuta.illustration.adapter.out.painter;

import ch.gdevxy.gemumasuta.illustration.application.IllustrationSettings;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainter;
import ch.gdevxy.gemumasuta.illustration.domain.PortraitPainters;
import ch.gdevxy.gemumasuta.provider.AiAccess;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Optional;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class ClientPainters implements PortraitPainters {

	private final AiAccess access;
	private final IllustrationSettings settings;
	private final ExecutorService threads = Executors.newVirtualThreadPerTaskExecutor();

	@Override
	public Optional<PortraitPainter> of(GmId gm) {
		return access.open(gm, Job.PAINTING).map(client -> new ClientPainter(client, settings.paintingTimeout(), threads));
	}
}
