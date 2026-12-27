package ch.gdevxy.gemumasuta.bookshelf.application;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.bookshelf.PageView;
import ch.gdevxy.gemumasuta.bookshelf.PassageView;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookState;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Hit;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Scope;
import ch.gdevxy.gemumasuta.bookshelf.domain.Books;
import ch.gdevxy.gemumasuta.bookshelf.domain.Question;
import ch.gdevxy.gemumasuta.bookshelf.domain.ShelvedBook;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Spot;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Finds things in books, without AI. */
@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class LookUp implements Bookshelf {

	private static final int MOST = 50;

	private final Books books;
	private final BookText text;

	/**
	 * @param meant what was looked for instead, or null
	 * @param loose true when the passages have only some of the words
	 */
	public record Found(List<Hit> passages, boolean more, String meant, boolean loose, int reading) {
	}

	/** @param book null for all books of the game */
	public Found search(GmId gm, GameKey game, String words, UUID book, int limit) {
		var searched = book == null ? books.of(gm, game) : List.of(books.find(gm, book).filter(one -> one.words().game().equals(game)).orElseThrow(LookUp::noBook));
		int reading = (int) searched.stream().filter(one -> one.state() == BookState.READING).count();
		var question = Question.of(words);
		if (searched.isEmpty() || question.isEmpty()) {
			return new Found(List.of(), false, null, false, reading);
		}
		int most = Math.clamp(limit, 1, MOST);
		var answer = answer(gm, new Scope(game, book), question, most + 1);
		return new Found(answer.hits().stream().limit(most).toList(), answer.hits().size() > most, answer.meant(), answer.loose(), reading);
	}

	private record Answer(List<Hit> hits, String meant, boolean loose) {

		static final Answer NOTHING = new Answer(List.of(), null, false);
	}

	/** First a price when one is asked for, then all words as written, then those the books know, without typing errors, and at last passages with only some of the words. */
	private Answer answer(GmId gm, Scope scope, Question question, int most) {
		var price = question.priced().map(thing -> price(gm, scope, thing, most)).orElse(Answer.NOTHING);
		if (!price.hits().isEmpty()) {
			return price;
		}
		var exact = text.search(gm, scope, question, most);
		if (!exact.isEmpty()) {
			return new Answer(exact, null, false);
		}
		var corrected = text.corrected(gm, scope, question);
		var known = corrected.orElse(question);
		if (known.isEmpty()) {
			return Answer.NOTHING;
		}
		var meant = corrected.map(Question::text).orElse(null);
		if (corrected.isPresent()) {
			var hits = text.search(gm, scope, known, most);
			if (!hits.isEmpty()) {
				return new Answer(hits, meant, false);
			}
		}
		if (known.words().size() < 2) {
			return Answer.NOTHING;
		}
		var hits = text.search(gm, scope, known.loosely(), most);
		return hits.isEmpty() ? Answer.NOTHING : new Answer(hits, meant, true);
	}

	private Answer price(GmId gm, Scope scope, Question thing, int most) {
		var exact = text.search(gm, scope, thing, most);
		if (!exact.isEmpty()) {
			return new Answer(exact, null, false);
		}
		return text.corrected(gm, scope, thing).filter(meant -> !meant.isEmpty())
				.map(meant -> new Answer(text.search(gm, scope, meant, most), meant.text(), false)).orElse(Answer.NOTHING);
	}

	public List<Spot> marks(GmId gm, UUID book, int page, String words) {
		var found = books.find(gm, book).orElseThrow(LookUp::noBook);
		var question = Question.of(words);
		if (question.isEmpty()) {
			return List.of();
		}
		var spots = text.spots(gm, book, page, question);
		return spots.isEmpty()
				? text.corrected(gm, new Scope(found.words().game(), book), question).map(meant -> text.spots(gm, book, page, meant)).orElse(List.of())
				: spots;
	}

	@Override
	public boolean hasBooks(GmId gm) {
		return books.count(gm) > 0;
	}

	@Override
	public List<BookCard> books(GmId gm, GameKey game) {
		return books.of(gm, game).stream().sorted(Comparator.comparing((ShelvedBook book) -> book.words().kind()).thenComparing(book -> book.words().title()))
				.map(book -> new BookCard(book.id(), book.words().title(), book.words().kind(), book.language(), book.pages(), book.state() == BookState.READY)).toList();
	}

	@Override
	public Lookup search(GmId gm, GameKey game, String words, int most) {
		var found = search(gm, game, words, null, most);
		var passages = text.passages(gm, game, found.passages().stream().map(Hit::id).toList());
		return new Lookup(passages, found.meant(), found.loose());
	}

	@Override
	public List<PassageView> mentions(GmId gm, GameKey game, String words, int most) {
		var question = Question.of(words);
		var hits = question.isEmpty() ? List.<Hit>of() : text.search(gm, new Scope(game, null), question.with(question.words()).loosely(), Math.clamp(most, 1, MOST));
		return text.passages(gm, game, hits.stream().map(Hit::id).toList());
	}

	@Override
	public PageView page(GmId gm, GameKey game, UUID book, int page) {
		return text.page(gm, game, book, page).orElseThrow(() -> new NotFoundException("Page"));
	}

	@Override
	public List<PageView> pages(GmId gm, GameKey game, UUID book, int from, int to) {
		if (books.find(gm, book).filter(one -> one.words().game().equals(game)).isEmpty()) {
			throw noBook();
		}
		return text.pages(gm, game, book, from, to);
	}

	@Override
	public List<PassageView> passages(GmId gm, GameKey game, Collection<UUID> ids) {
		return text.passages(gm, game, ids);
	}

	@Override
	public List<PageRef> find(GmId gm, List<Place> places) {
		return books.find(gm, places);
	}

	private static NotFoundException noBook() {
		return new NotFoundException("Book");
	}
}
