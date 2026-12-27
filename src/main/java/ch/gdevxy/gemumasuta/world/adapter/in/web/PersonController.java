package ch.gdevxy.gemumasuta.world.adapter.in.web;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import ch.gdevxy.gemumasuta.world.application.PeopleService;
import ch.gdevxy.gemumasuta.world.domain.Profile;
import java.util.List;
import java.util.Map;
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
@RequestMapping("/api/campaigns/{campaign}/people")
@RequiredArgsConstructor
class PersonController {

	private final PeopleService people;

	@PostMapping
	PersonView add(GmId gm, @PathVariable UUID campaign, @RequestBody PersonRequest request) {
		return people.add(gm, new CampaignId(campaign), request.profile(), request.place());
	}

	@PutMapping("/{id}")
	PersonView revise(GmId gm, @PathVariable UUID campaign, @PathVariable UUID id, @RequestBody PersonRequest request) {
		return people.revise(gm, new CampaignId(campaign), id, request.profile(), request.place(), request.readVersion());
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void remove(GmId gm, @PathVariable UUID campaign, @PathVariable UUID id) {
		people.remove(gm, new CampaignId(campaign), id);
	}

	/**
	 * @param source null when they come from no book, and when nothing about that changes
	 * @param version null for somebody new
	 */
	record PersonRequest(String name, String role, boolean group, String wants, String fears, String look, String voice,
			String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet,
			List<Skill> skills, List<Attack> attacks, String gear, PageRef source, Long version) {

		Profile profile() {
			return Profile.written(name, role, group, wants, fears, look, voice, hello, ask, push, never, sheet, skills, attacks, gear);
		}

		Place place() {
			return source == null || source.bookId() == null ? null : new Place(source.bookId(), source.page());
		}

		long readVersion() {
			if (version == null) {
				throw new InvalidInputException("The version that was read is missing");
			}
			return version;
		}
	}
}
