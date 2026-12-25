package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.world.WorldView.Attack;
import ch.gdevxy.gemumasuta.world.WorldView.Line;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.WorldView.SecretView;
import ch.gdevxy.gemumasuta.world.WorldView.Skill;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** What the game master receives. Mirrors the Assistant section of frontend/src/api/contract.ts. */
public final class Drafts {

	private Drafts() {
	}

	public record Question(String question, List<String> suggestions) {
	}

	public record Answer(String question, String answer) {
	}

	public record Outline(String title, String premise, String tone, List<SecretView> secrets, List<NewPerson> people, SessionDraft session) {
	}

	public record SessionDraft(String title, String recap, String opening, List<Hour> timeline, List<NewScene> scenes) {
	}

	public record PersonDraft(String name, String role, boolean group, String wants, String fears, String look, String voice,
			String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet, List<Skill> skills, List<Attack> attacks, String gear) {

		/** Who they are was decided before their words were written, and it stands. */
		public NewPerson as(PersonView known) {
			return new NewPerson(known.id(), known.name(), known.role(), known.group(), known.wants(), known.fears(), known.look(),
					known.voice(), hello, ask, push, known.never(), sheet, skills, attacks, gear);
		}
	}

	public record CueDraft(String prompt, String read, List<Spoken> lines, String note) {
	}

	public record Spoken(String who, String say, String how) {
	}

	public record Gap(String question, String why, String suggestion) {
	}

	/** @param personId null when the world itself moves */
	public record Move(UUID personId, String text) {
	}
}
