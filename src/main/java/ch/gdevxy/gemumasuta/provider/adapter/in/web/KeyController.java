package ch.gdevxy.gemumasuta.provider.adapter.in.web;

import ch.gdevxy.gemumasuta.provider.AiProvider;
import ch.gdevxy.gemumasuta.provider.Job;
import ch.gdevxy.gemumasuta.provider.application.KeyCabinet;
import ch.gdevxy.gemumasuta.provider.domain.ApiKey;
import ch.gdevxy.gemumasuta.provider.domain.KeyRing;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
class KeyController {

	private final KeyCabinet keys;

	@GetMapping
	SourcesResponse sources(GmId gm) {
		return SourcesResponse.of(keys.of(gm));
	}

	@PutMapping("/keys/{provider}")
	SourcesResponse add(GmId gm, @PathVariable AiProvider provider, @RequestBody KeyRequest request) {
		return SourcesResponse.of(keys.add(gm, provider, request.key()));
	}

	@DeleteMapping("/keys/{provider}")
	SourcesResponse remove(GmId gm, @PathVariable AiProvider provider) {
		return SourcesResponse.of(keys.remove(gm, provider));
	}

	@PutMapping("/choice")
	SourcesResponse choose(GmId gm, @RequestBody ChoiceRequest choice) {
		return SourcesResponse.of(keys.choose(gm, choice.painting(), choice.writing()));
	}

	record KeyRequest(String key) {

		/** Spring logs what it read when somebody turns on its debug messages. */
		@Override
		public String toString() {
			return "KeyRequest[...]";
		}
	}

	record ChoiceRequest(AiProvider painting, AiProvider writing) {
	}

	record SourcesResponse(List<Source> providers, AiProvider painting, AiProvider writing) {

		static SourcesResponse of(KeyRing ring) {
			return new SourcesResponse(Arrays.stream(AiProvider.values()).map(provider -> Source.of(provider, ring)).toList(),
					ring.doing(Job.PAINTING).orElse(null), ring.doing(Job.WRITING).orElse(null));
		}
	}

	record Source(AiProvider provider, String name, String keyEnding) {

		static Source of(AiProvider provider, KeyRing ring) {
			var ending = Optional.ofNullable(ring.keys().get(provider)).map(ApiKey::ending).orElse(null);
			return new Source(provider, provider.title(), ending);
		}
	}
}
