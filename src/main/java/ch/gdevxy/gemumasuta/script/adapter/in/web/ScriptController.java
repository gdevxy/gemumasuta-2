package ch.gdevxy.gemumasuta.script.adapter.in.web;

import ch.gdevxy.gemumasuta.script.Atmosphere;
import ch.gdevxy.gemumasuta.script.Detail;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Mood;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.script.Scripts.NewSession;
import ch.gdevxy.gemumasuta.script.SessionCard;
import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.SessionView;
import ch.gdevxy.gemumasuta.script.SessionView.FightView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.script.application.ScriptService;
import ch.gdevxy.gemumasuta.script.domain.SessionHead;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.Track;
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
@RequestMapping("/api")
@RequiredArgsConstructor
class ScriptController {

	private final ScriptService scripts;

	@GetMapping("/campaigns/{campaign}/sessions")
	List<SessionCard> cards(GmId gm, @PathVariable UUID campaign) {
		return scripts.cards(gm, new CampaignId(campaign));
	}

	@PostMapping("/campaigns/{campaign}/sessions")
	SessionView create(GmId gm, @PathVariable UUID campaign, @RequestBody SessionRequest session) {
		return scripts.create(gm, new NewSession(new CampaignId(campaign), session.title(), session.recap(), session.opening(),
				session.timeline(), session.scenes()));
	}

	@GetMapping("/sessions/{id}")
	SessionView view(GmId gm, @PathVariable UUID id) {
		return scripts.view(gm, new SessionId(id));
	}

	@PutMapping("/sessions/{id}")
	SessionView rewrite(GmId gm, @PathVariable UUID id, @RequestBody HeadRequest head) {
		return scripts.rewrite(gm, new SessionId(id), SessionHead.written(head.title(), head.recap(), head.opening(), head.timeline()),
				head.sceneOrder(), head.version());
	}

	@DeleteMapping("/sessions/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void remove(GmId gm, @PathVariable UUID id) {
		scripts.remove(gm, new SessionId(id));
	}

	@PostMapping("/sessions/{id}/scenes")
	SceneView addScene(GmId gm, @PathVariable UUID id, @RequestBody NewScene scene) {
		return scripts.addScene(gm, new SessionId(id), scene);
	}

	@PutMapping("/sessions/{id}/scenes/{scene}")
	SceneView rewriteScene(GmId gm, @PathVariable UUID id, @PathVariable UUID scene, @RequestBody SceneRequest request) {
		return scripts.rewriteScene(gm, new SessionId(id), scene, request.text(), request.pictureId(), request.version());
	}

	@GetMapping("/sessions/{id}/scenes/{scene}/picture/description")
	Description pictureDescription(GmId gm, @PathVariable UUID id, @PathVariable UUID scene) {
		return new Description(scripts.describePicture(gm, new SessionId(id), scene));
	}

	@DeleteMapping("/sessions/{id}/scenes/{scene}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void removeScene(GmId gm, @PathVariable UUID id, @PathVariable UUID scene) {
		scripts.removeScene(gm, new SessionId(id), scene);
	}

	record Description(String text) {
	}

	record SessionRequest(String title, String recap, String opening, List<Hour> timeline, List<NewScene> scenes) {
	}

	record HeadRequest(String title, String recap, String opening, List<Hour> timeline, List<UUID> sceneOrder, long version) {
	}

	record SceneRequest(String name, String place, Mood mood, Atmosphere atmosphere, UUID pictureId, List<String> readAloud, List<Detail> lookCloser, List<Detail> notes,
			List<UUID> people, List<UUID> secrets, List<String> moments, FightView fight, List<Track> music, long version) {

		NewScene text() {
			return new NewScene(name, place, mood, atmosphere, readAloud, lookCloser, notes, people, secrets, moments, fight, music);
		}
	}
}
