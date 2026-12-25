package ch.gdevxy.gemumasuta.world.adapter.in.web;

import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.application.SecretService;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/campaigns/{campaign}/secrets")
@RequiredArgsConstructor
class SecretController {

	private final SecretService secrets;

	@PostMapping
	SecretView add(GmId gm, @PathVariable UUID campaign, @RequestBody SecretRequest request) {
		return secrets.add(gm, new CampaignId(campaign), request.text());
	}

	@PutMapping("/{id}")
	SecretView rewrite(GmId gm, @PathVariable UUID campaign, @PathVariable UUID id, @RequestBody SecretRequest request) {
		return secrets.rewrite(gm, new CampaignId(campaign), id, request.text());
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void remove(GmId gm, @PathVariable UUID campaign, @PathVariable UUID id) {
		secrets.remove(gm, new CampaignId(campaign), id);
	}

	record SecretRequest(String text) {
	}
}
