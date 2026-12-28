package ch.gdevxy.gemumasuta.world.adapter.in.web;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Track;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.WorldView.CampaignView;
import ch.gdevxy.gemumasuta.world.Worlds;
import ch.gdevxy.gemumasuta.world.Worlds.NewWorld;
import ch.gdevxy.gemumasuta.world.application.CampaignService;
import ch.gdevxy.gemumasuta.world.domain.CampaignCard;
import ch.gdevxy.gemumasuta.world.domain.CampaignDetails;
import ch.gdevxy.gemumasuta.world.domain.Party;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/campaigns")
@RequiredArgsConstructor
class CampaignController {

	private final Worlds worlds;
	private final CampaignService campaigns;

	@GetMapping
	List<CampaignCard> list(GmId gm) {
		return campaigns.list(gm);
	}

	@PostMapping
	WorldView create(GmId gm, @RequestBody NewWorld world) {
		return worlds.view(gm, worlds.create(gm, world));
	}

	@GetMapping("/{id}")
	WorldView view(GmId gm, @PathVariable UUID id) {
		return worlds.view(gm, new CampaignId(id));
	}

	@PutMapping("/{id}")
	CampaignView revise(GmId gm, @PathVariable UUID id, @RequestBody CampaignRequest request) {
		return campaigns.revise(gm, new CampaignId(id), request.game(), request::details, request.version());
	}

	@PutMapping("/{id}/pin")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void pin(GmId gm, @PathVariable UUID id, @RequestBody Pin pin) {
		campaigns.pin(gm, new CampaignId(id), pin.pinned());
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void remove(GmId gm, @PathVariable UUID id) {
		campaigns.remove(gm, new CampaignId(id));
	}

	record Pin(boolean pinned) {
	}

	record CampaignRequest(GameKey game, Language language, String title, String premise, String tone, List<String> players, List<Party.Entry> party,
			List<Track> music, long version) {

		CampaignDetails details(Party before) {
			return CampaignDetails.written(title, premise, tone, after(before), language).withMusic(music);
		}

		private Party after(Party before) {
			if (party != null) {
				return before.revised(party);
			}
			return players == null ? before : before.renamed(players);
		}
	}
}
