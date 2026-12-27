package ch.gdevxy.gemumasuta.assistant.adapter.out.writer;

import ch.gdevxy.gemumasuta.assistant.application.AssistantSettings;
import ch.gdevxy.gemumasuta.assistant.domain.Writer;
import ch.gdevxy.gemumasuta.assistant.domain.Writers;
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
class ClientWriters implements Writers {

	private final AiAccess access;
	private final AssistantSettings settings;
	private final ExecutorService threads = Executors.newVirtualThreadPerTaskExecutor();

	@Override
	public boolean available(GmId gm) {
		return access.has(gm, Job.WRITING);
	}

	@Override
	public Optional<Writer> of(GmId gm) {
		return access.open(gm, Job.WRITING).map(client -> new ClientWriter(client, settings, threads));
	}
}
