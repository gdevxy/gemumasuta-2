package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.play.EveningView.Find;
import ch.gdevxy.gemumasuta.script.Hour;
import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import ch.gdevxy.gemumasuta.world.Track;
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

	/** @param source the page they come from, or null */
	public record PersonDraft(String name, String role, boolean group, String wants, String fears, String look, String voice,
			String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet, List<Skill> skills, List<Attack> attacks, String gear, PageRef source) {

		/** Who they are was decided before their words were written, and it stands. */
		public NewPerson as(PersonView known) {
			return new NewPerson(known.id(), known.name(), known.role(), known.group(), known.wants(), known.fears(), known.look(),
					known.voice(), hello, ask, push, known.never(), sheet, skills, attacks, gear);
		}
	}

	public record CueDraft(String prompt, String read, List<Spoken> lines, String note, List<Find> finds) {
	}

	public record Spoken(String who, String say, String how) {
	}

	public record Gap(String question, String why, String suggestion) {
	}

	/**
	 * What the books say. Numbers in {@code pages} of a part are places in the list of pages, from 0.
	 *
	 * @param answer empty when the books say nothing about it. The pages are then the nearest ones
	 * @param table null when there is none that matters
	 */
	public record BookAnswer(String answer, List<Said> steps, List<Roll> rolls, Table table, List<Said> exceptions, List<PageRef> pages) {

		public static BookAnswer nothing(List<PageRef> nearest) {
			return new BookAnswer("", List.of(), List.of(), null, List.of(), nearest);
		}
	}

	public record Said(String text, List<Integer> pages) {
	}

	public record Roll(String who, String roll, String against, List<Integer> pages) {
	}

	public record Table(List<String> head, List<List<String>> rows, List<Integer> pages) {
	}

	/** A piece that exists, for the game master to find. Its address is not known, and never made up. */
	public record TrackDraft(String title, String by, String why, Track.During during) {
	}

	/** @param personId null when the world itself moves */
	public record Move(UUID personId, String text) {
	}
}
