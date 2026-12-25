package ch.gdevxy.gemumasuta.world.adapter.in.web;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.FactView;
import ch.gdevxy.gemumasuta.world.WorldView.Origin;
import ch.gdevxy.gemumasuta.world.application.FactService;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/campaigns/{campaign}/facts")
@RequiredArgsConstructor
class FactController {

	private final FactService facts;

	@PostMapping
	FactView remember(GmId gm, @PathVariable UUID campaign, @RequestBody FactRequest request) {
		return facts.remember(gm, new CampaignId(campaign), request.text(), request.origin());
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void forget(GmId gm, @PathVariable UUID campaign, @PathVariable UUID id) {
		facts.forget(gm, new CampaignId(campaign), id);
	}

	record FactRequest(String text, Origin origin) {
	}
}
