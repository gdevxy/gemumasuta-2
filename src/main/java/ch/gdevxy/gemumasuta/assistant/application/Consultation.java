package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.Goods;
import ch.gdevxy.gemumasuta.assistant.domain.Handles;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.BookWords;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.BookWordsPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.repair.Clean;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.BookCard;
import ch.gdevxy.gemumasuta.bookshelf.PassageView;
import ch.gdevxy.gemumasuta.script.SessionView.SceneView;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.LanguageGuess;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Opens the books of the game for something that is being written. The search takes no time worth mentioning.
 * Only when books are in another language than the story, one short call says what to look for there, and everything goes on without it when it does not come.
 */
@Component
@RequiredArgsConstructor
class Consultation {

	private static final int PASSAGES_EACH = 4;
	private static final int WORDS_AT_THE_TABLE = 1_500;
	private static final int WORDS_BEFORE = 2_500;
	private static final int MOST_PEOPLE = 3;
	private static final int WORDS_EACH = 12;
	private static final int MOST_PARTS = 4;
	private static final int MOST_TERMS = 10;
	private static final int MOST_TERMS_EACH = 6;
	private static final int LONGEST_TERM = 40;

	private final Bookshelf bookshelf;
	private final SideBySide sideBySide;
	private final BookWordMemory memory = new BookWordMemory();

	/**
	 * What is there to look things up for one request.
	 *
	 * @param foreign the languages of books that are not the one of the story
	 * @param people who is there, whoever the request names first
	 */
	record Shelf(GmId gm, Story story, List<BookCard> books, Set<Language> foreign, String request, List<PersonView> people, boolean atTheTable) {

		/** The most calls it takes to look something up here. */
		int calls() {
			return foreign.isEmpty() ? 0 : 1;
		}

		boolean isAllForeign() {
			return books.stream().allMatch(book -> foreign.contains(book.language()));
		}
	}

	Shelf atTheTable(GmId gm, Story story, SceneView scene, String request) {
		var said = request.toLowerCase(Locale.ROOT);
		var present = story.world().people().stream().filter(person -> scene.people().contains(person.id()))
				.sorted(Comparator.comparing((PersonView person) -> !said.contains(person.name().toLowerCase(Locale.ROOT)))).limit(MOST_PEOPLE).toList();
		return shelf(gm, story, request, present, true);
	}

	Shelf before(GmId gm, Story story, String brief) {
		return shelf(gm, story, brief, List.of(), false);
	}

	private Shelf shelf(GmId gm, Story story, String request, List<PersonView> people, boolean atTheTable) {
		var books = request.isBlank() ? List.<BookCard>of() : bookshelf.books(gm, story.game().key());
		var foreign = books.isEmpty() ? Set.<Language>of() : languageOf(story, request)
				.map(own -> books.stream().map(BookCard::language).filter(Objects::nonNull).filter(language -> language != own).collect(Collectors.toSet())).orElse(Set.of());
		return new Shelf(gm, story, books, foreign, request, people, atTheTable);
	}

	/** Stories whose game master never chose a language are recognised by their text. */
	private static Optional<Language> languageOf(Story story, String request) {
		var campaign = story.world().campaign();
		if (campaign.language() != null) {
			return Optional.of(campaign.language());
		}
		var people = story.world().people().stream().flatMap(person -> Stream.of(person.wants(), person.look(), person.hello()));
		var scenes = story.scenes().stream().flatMap(scene -> scene.readAloud().stream());
		var texts = Stream.of(Stream.of(request, campaign.premise(), campaign.tone()), people, scenes).flatMap(part -> part);
		return LanguageGuess.of(texts.filter(Objects::nonNull).flatMap(text -> Stream.of(text.split("[^\\p{L}]+"))).filter(word -> !word.isEmpty()).toList());
	}

	/** What was asked for, whoever is there, what they carry, and what things are worth. */
	Excerpts open(Shelf shelf, Pen pen) {
		if (shelf.books().isEmpty()) {
			return Excerpts.NONE;
		}
		var asked = shelf.foreign().isEmpty() ? Optional.<List<String>>empty() : translated(shelf, pen);
		var searches = new ArrayList<String>();
		if (asked.isEmpty() || !shelf.isAllForeign()) {
			searches.addAll(parts(shelf.request()));
		}
		asked.ifPresent(searches::addAll);
		shelf.people().forEach(person -> searches.add(person.name() + " " + memory.of(person, shelf.foreign()).orElse(person.role())));
		searches.addAll(parts(shelf.people().stream().filter(person -> memory.of(person, shelf.foreign()).isEmpty() || !shelf.isAllForeign())
				.map(PersonView::gear).collect(Collectors.joining(" "))));
		if (shelf.atTheTable()) {
			searches.add(Goods.words(shelf.books().stream().map(BookCard::language).toList()));
		}
		var found = sideBySide.run(searches.stream().filter(search -> !search.isBlank())
				.<Callable<List<PassageView>>>map(search -> () -> bookshelf.mentions(shelf.gm(), shelf.story().game().key(), search, PASSAGES_EACH)).toList());
		return Excerpts.of(inTurns(found), shelf.atTheTable() ? WORDS_AT_THE_TABLE : WORDS_BEFORE);
	}

	/** @return searches for the request, or nothing when no answer came */
	private Optional<List<String>> translated(Shelf shelf, Pen pen) {
		var unknown = shelf.people().stream().filter(person -> memory.of(person, shelf.foreign()).isEmpty()).toList();
		return pen.tryOnce(BookWordsPrompt.of(shelf.story().game(), shelf.foreign(), shelf.request(), unknown), raw -> {
			remember(raw, unknown, shelf.foreign());
			var terms = Clean.texts(raw.request(), MOST_TERMS, LONGEST_TERM);
			return terms.isEmpty() ? null : parts(String.join(" ", terms));
		});
	}

	private void remember(BookWords raw, List<PersonView> people, Set<Language> languages) {
		Clean.list(raw.people(), people.size(), said -> said).forEach(said -> {
			var words = String.join(" ", Clean.texts(said.words(), MOST_TERMS_EACH, LONGEST_TERM));
			for (int at = 0; at < people.size(); at++) {
				if (Handles.normal(said.person()).equals("p" + (at + 1)) && !words.isBlank()) {
					memory.remember(people.get(at), languages, words);
				}
			}
		});
	}

	/** A search reads only so many words, and what matters may come late in a text. */
	static List<String> parts(String text) {
		var words = List.of(text.strip().split("\\s+"));
		return IntStream.range(0, Math.min(MOST_PARTS, Math.ceilDiv(words.size(), WORDS_EACH)))
				.mapToObj(part -> String.join(" ", words.subList(part * WORDS_EACH, Math.min(words.size(), (part + 1) * WORDS_EACH)))).toList();
	}

	/** The best of each search, then the second of each, and so on. */
	static List<PassageView> inTurns(List<List<PassageView>> found) {
		int most = found.stream().mapToInt(List::size).max().orElse(0);
		return IntStream.range(0, most).boxed().flatMap(place -> found.stream().filter(list -> list.size() > place).map(list -> list.get(place))).toList();
	}
}
