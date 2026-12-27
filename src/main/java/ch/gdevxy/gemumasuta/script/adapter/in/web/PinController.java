package ch.gdevxy.gemumasuta.script.adapter.in.web;

import ch.gdevxy.gemumasuta.script.application.PinService;
import ch.gdevxy.gemumasuta.script.application.PinService.PinnedPage;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/campaigns/{campaign}/pins")
@RequiredArgsConstructor
class PinController {

	private final PinService pins;

	@GetMapping
	List<PinResponse> pins(GmId gm, @PathVariable UUID campaign) {
		return answer(pins.pins(gm, new CampaignId(campaign)));
	}

	@PostMapping
	List<PinResponse> pin(GmId gm, @PathVariable UUID campaign, @RequestBody PinRequest pin) {
		return answer(pins.pin(gm, new CampaignId(campaign), pin.bookId(), pin.page(), pin.title()));
	}

	@DeleteMapping("/{id}")
	List<PinResponse> remove(GmId gm, @PathVariable UUID campaign, @PathVariable UUID id) {
		return answer(pins.remove(gm, new CampaignId(campaign), id));
	}

	private static List<PinResponse> answer(List<PinnedPage> pages) {
		return pages.stream().map(PinResponse::of).toList();
	}

	record PinRequest(UUID bookId, int page, String title) {
	}

	record PinResponse(UUID id, UUID bookId, String book, int page, String printed, String title) {

		static PinResponse of(PinnedPage pin) {
			return new PinResponse(pin.id(), pin.at().bookId(), pin.at().book(), pin.at().page(), pin.at().printed(), pin.title());
		}
	}
}
