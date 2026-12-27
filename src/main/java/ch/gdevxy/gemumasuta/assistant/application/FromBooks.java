package ch.gdevxy.gemumasuta.assistant.application;

import ch.gdevxy.gemumasuta.assistant.domain.Drafts.BookAnswer;
import ch.gdevxy.gemumasuta.assistant.domain.Drafts.PersonDraft;
import ch.gdevxy.gemumasuta.assistant.domain.Excerpts;
import ch.gdevxy.gemumasuta.assistant.domain.Hits;
import ch.gdevxy.gemumasuta.assistant.domain.Story;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import ch.gdevxy.gemumasuta.assistant.domain.answer.Answers.SearchWords;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.FromBookPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.prompt.LookUpPrompt;
import ch.gdevxy.gemumasuta.assistant.domain.repair.BookRepair;
import ch.gdevxy.gemumasuta.assistant.domain.repair.Clean;
import ch.gdevxy.gemumasuta.assistant.domain.repair.Repair;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.BookCard;
import ch.gdevxy.gemumasuta.bookshelf.PageView;
import ch.gdevxy.gemumasuta.bookshelf.PassageView;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.Rulesets;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.InvalidInputException;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import ch.gdevxy.gemumasuta.world.CampaignId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Answers from the books a game master brought, and from nothing else. */
@Service
@RequiredArgsConstructor
public class FromBooks {

	private static final int MOST_PASSAGES = 14;
	private static final int MOST_SEARCHES = 4;
	private static final int PASSAGES_EACH = 8;
	private static final int READ_ON = 3;

	private final Bookshelf bookshelf;
	private final Rulesets rulesets;
	private final Library library;
	private final Allowance allowance;

	/** @param campaign gives the language to answer in, null for the one of the question */
	public BookAnswer lookUp(GmId gm, GameKey key, CampaignId campaign, String question) {
		GameSystem game = rulesets.get(key);
		var language = campaign == null ? null : library.campaign(gm, campaign).world().campaign().language();
		String request = Request.question(question);
		var books = bookshelf.books(gm, key);
		if (books.isEmpty()) {
			return BookAnswer.nothing(List.of());
		}
		return allowance.spend(gm, 1, Pen.MOST_ATTEMPTS, pen -> {
			var excerpts = Excerpts.of(readOn(gm, key, passages(gm, pen, game, books, request)), Excerpts.MOST_WORDS);
			return excerpts.isEmpty() ? BookAnswer.nothing(List.of())
					: pen.write(LookUpPrompt.answer(game, language, request, excerpts), new BookRepair(excerpts, request)::answer);
		});
	}

	/** The question may be in another language than the books, or say it in other words. */
	private List<PassageView> passages(GmId gm, Pen pen, GameSystem game, List<BookCard> books, String question) {
		var found = bookshelf.search(gm, game.key(), question, MOST_PASSAGES);
		if (Hits.areEnough(found, question) || !pen.mayDoMore() && !found.passages().isEmpty()) {
			return found.passages();
		}
		List<String> searches;
		try {
			var words = LookUpPrompt.words(game, books, question);
			Function<SearchWords, List<String>> repair = raw -> Clean.texts(raw.searches(), MOST_SEARCHES, Clean.NAME);
			searches = pen.mayDoMore() ? pen.write(words, repair) : pen.writeOnce(words, repair);
		} catch (WriterUnavailableException e) {
			if (found.passages().isEmpty()) {
				throw e;
			}
			return found.passages();
		}
		var better = searches.stream().map(words -> bookshelf.search(gm, game.key(), words, PASSAGES_EACH).passages()).toList();
		return Stream.concat(Consultation.inTurns(better).stream(), found.passages().stream()).toList();
	}

	/** A rule may go on below the same heading on the next page. */
	private List<PassageView> readOn(GmId gm, GameKey game, List<PassageView> passages) {
		var whole = new ArrayList<PassageView>();
		for (int place = 0; place < passages.size(); place++) {
			var passage = passages.get(place);
			whole.add(passage);
			if (place < READ_ON && !passage.heading().isBlank()) {
				bookshelf.pages(gm, game, passage.at().bookId(), passage.at().page(), passage.at().page() + 1).stream().flatMap(page -> page.passages().stream())
						.filter(other -> other.heading().equals(passage.heading())).forEach(whole::add);
			}
		}
		return whole;
	}

	/** @param name empty when the page has only one */
	public PersonDraft person(GmId gm, CampaignId campaign, UUID book, int page, String name) {
		Story story = library.campaign(gm, campaign);
		String who = Request.name(name);
		var excerpts = Excerpts.of(pages(gm, story.game().key(), book, page).stream().flatMap(read -> read.passages().stream()).toList(), Excerpts.MOST_WORDS);
		if (excerpts.isEmpty()) {
			throw new InvalidInputException("There is no text on this page to read somebody from.");
		}
		return allowance.spend(gm, 1, pen -> pen.write(FromBookPrompt.of(story, who, excerpts),
				raw -> new Repair(rulesets, story.game(), story.world()).fromBook(raw, who, excerpts)));
	}

	private List<PageView> pages(GmId gm, GameKey game, UUID book, int page) {
		var pages = bookshelf.pages(gm, game, book, page, page + 1);
		if (pages.isEmpty() || pages.getFirst().at().page() != page) {
			if (page < 1 || bookshelf.books(gm, game).stream().noneMatch(card -> card.id().equals(book) && page <= card.pages())) {
				throw new NotFoundException("Page");
			}
			throw new InvalidInputException("This page is still being read. Try again in a moment.");
		}
		return pages;
	}
}
