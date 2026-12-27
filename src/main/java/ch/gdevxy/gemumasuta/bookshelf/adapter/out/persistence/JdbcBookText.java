package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.bookshelf.PageView;
import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import ch.gdevxy.gemumasuta.bookshelf.PassageView;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookText;
import ch.gdevxy.gemumasuta.bookshelf.domain.Question;
import ch.gdevxy.gemumasuta.bookshelf.domain.Spelling;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Spot;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@RequiredArgsConstructor
class JdbcBookText implements BookText {

	private static final String EXCERPT = "HighlightAll=true, StartSel=" + Excerpt.HIT_BEGINS + ", StopSel=" + Excerpt.HIT_ENDS;
	private static final int CANDIDATES = 200;
	private static final int SHORTEST_REST = 20;
	private static final String BRACKETS = "(?<=\\S)\\s*[\\[(].*$";
	private static final String MY_PASSAGES = """
			SELECT p.*, b.id AS book_id, b.title AS book, g.printed FROM bookshelf.passage p
			JOIN bookshelf.page g ON g.file_id = p.file_id AND g.number = p.page
			JOIN bookshelf.book b ON b.file_id = p.file_id AND b.gm_id = :gm AND b.game = :game""";

	private final JdbcClient jdbc;
	private final JsonColumns json;

	/** Files whose text is in the same language are searched together. */
	private record Shelf(String configuration, UUID[] files) {

		String query() {
			return Arrays.stream(files).map(file -> "'" + file + "'").collect(Collectors.joining(" | "));
		}
	}

	private record Scored(Hit hit, double score, boolean priced) {
	}

	private List<Shelf> shelves(GmId gm, Scope scope) {
		return jdbc.sql("""
				SELECT 'bookshelf.' || coalesce(f.language, 'plain') AS configuration, array_agg(f.id) AS files
				FROM bookshelf.book b JOIN bookshelf.file f ON f.id = b.file_id
				WHERE b.gm_id = :gm AND b.game = :game AND (:book::uuid IS NULL OR b.id = :book::uuid) AND f.read > 0
				GROUP BY 1 ORDER BY 1""")
				.param("gm", gm.value()).param("game", scope.game().value()).param("book", scope.book(), Types.OTHER)
				.query((row, _) -> new Shelf(row.getString("configuration"), (UUID[]) row.getArray("files").getArray())).list();
	}

	@Override
	@Transactional(readOnly = true)
	public List<Hit> search(GmId gm, Scope scope, Question question, int most) {
		var found = new ArrayList<Scored>();
		for (var shelf : shelves(gm, scope)) {
			var terms = Terms.of(question, shelf.configuration(), shelf.files(), jdbc);
			if (!terms.isEmpty()) {
				found.addAll(search(gm, shelf, terms, question, most));
			}
		}
		if (question.price() && found.stream().noneMatch(Scored::priced)) {
			return List.of();
		}
		return found.stream().sorted(Comparator.comparingDouble(Scored::score).reversed()).limit(most).map(Scored::hit).toList();
	}

	/**
	 * A passage whose heading is what was asked for comes first, then those with a table that has a row for it, then those that mention it. Lists of page numbers come last.
	 * Whoever asks for a price gets the table with prices that has the thing first.
	 * A few letters that go on from the page before are no answer.
	 * A heading is as good as the share of the question that it has, and the share of it that was asked for. What stands behind it in brackets is no part of its name.
	 * A common word is in tens of thousands of passages, so a promise that is cheap to work out chooses those that are looked at closely. It is never much lower than the score.
	 * When the terms are counted, each vector is unpacked once and not again for every term.
	 */
	private List<Scored> search(GmId gm, Shelf shelf, Terms terms, Question question, int most) {
		return jdbc.sql("""
				WITH promising AS MATERIALIZED (
				  SELECT id, asked, base,
				    (base + 2.0 * power(asked::real / :terms, 2) * CASE WHEN starts THEN 1.5 ELSE 0.5 END
				      + CASE WHEN kind <> 'TABLE' THEN 0 WHEN has_prices THEN 4 ELSE 1 END) * CASE WHEN listing THEN 0.1 ELSE 1 END AS promise
				  FROM (SELECT id, kind, starts, listing, asked, has_prices, ts_rank('{0.05, 0.15, 0.4, 1.0}', unpacked, :query::tsquery, 1)
				        + CASE WHEN asked > 0 AND title @@ :whole::tsquery THEN 0.5 ELSE 0 END + CASE WHEN has_prices THEN 0.3 ELSE 0 END + %s AS base
				      FROM (SELECT id, kind, starts, listing, title, %s AS unpacked, %s AS asked, %s AS has_prices FROM bookshelf.passage
				        WHERE file_id = ANY(:files) AND search @@ (:query::tsquery && :shelf::tsquery) AND (starts OR length(text) >= :fragment) OFFSET 0) AS p OFFSET 0) AS q
				  ORDER BY promise DESC, id LIMIT :candidates),
				hit AS MATERIALIZED (
				  SELECT p.id, p.file_id, p.page, p.kind, p.heading, p.path, p.text,
				    (c.base + 2.0 * power(c.asked::real / :terms, 2) * least(1, c.asked::real / greatest(length(n.name), 1)) * CASE WHEN p.starts THEN 1 ELSE 0.5 END
				      + CASE WHEN p.starts AND :name IN (lower(unaccent(p.heading)), lower(unaccent(regexp_replace(p.heading, :brackets, '')))) THEN 1 ELSE 0 END
				      + r.worth)
				    * CASE WHEN p.listing THEN 0.1 WHEN p.text = '' THEN 0.4 ELSE 1 END AS score, r.worth = 4 AS priced
				  FROM promising c JOIN bookshelf.passage p ON p.id = c.id
				  CROSS JOIN LATERAL (SELECT CASE WHEN p.heading ~ :brackets THEN to_tsvector(:configuration::regconfig, regexp_replace(p.heading, :brackets, '')) ELSE p.title END AS name) AS n
				  CROSS JOIN LATERAL (SELECT CASE WHEN p.kind <> 'TABLE' THEN 0
				    WHEN :price AND p.search @@ :prices::tsquery AND lower(unaccent(p.text)) ~ ('(?n)(^|\\| )' || :cell) THEN 4
				    WHEN EXISTS (SELECT 1 FROM jsonb_array_elements(p.cells) AS line WHERE lower(unaccent(line ->> 0)) = :name) THEN 1
				    WHEN lower(unaccent(p.text)) ~ ('(?n)^' || :cell) THEN 0.5 ELSE 0 END AS worth) AS r
				  ORDER BY score DESC, p.file_id, p.page, p.position LIMIT :most)
				SELECT hit.*, b.id AS book_id, b.title AS book, g.printed, ts_headline(:configuration::regconfig, hit.text, :query::tsquery, :excerpt) AS excerpt
				FROM hit
				JOIN bookshelf.book b ON b.file_id = hit.file_id AND b.gm_id = :gm
				JOIN bookshelf.page g ON g.file_id = hit.file_id AND g.number = hit.page
				ORDER BY score DESC, b.title, hit.page""".formatted(question.loose() ? terms.counted("unpacked") : "0", question.loose() ? "search || ''::tsvector" : "search",
						terms.counted("title"), question.price() ? "search @@ :prices::tsquery" : "false"))
				.params(terms.named())
				.param("query", question.loose() ? terms.any() : terms.all()).param("terms", terms.each().size()).param("name", terms.name()).param("cell", terms.cell())
				.param("whole", terms.whole()).param("brackets", BRACKETS).param("files", shelf.files()).param("shelf", shelf.query()).param("most", most)
				.param("price", question.price()).param("prices", question.price() ? prices(shelf) : "").param("candidates", CANDIDATES).param("fragment", SHORTEST_REST)
				.param("configuration", shelf.configuration()).param("excerpt", EXCERPT).param("gm", gm.value())
				.query((row, _) -> new Scored(new Hit(row.getObject("id", UUID.class), at(row), PassageKind.valueOf(row.getString("kind")),
						row.getString("heading"), texts(row, "path"), Excerpt.of(row.getString("excerpt"))), row.getDouble("score"), row.getBoolean("priced")))
				.list();
	}

	private String prices(Shelf shelf) {
		return jdbc.sql("SELECT string_agg(DISTINCT '(' || plainto_tsquery(:configuration::regconfig, word)::text || ')', ' | ') FROM unnest(:words::text[]) AS word")
				.param("configuration", shelf.configuration()).param("words", Question.ABOVE_PRICES.toArray(String[]::new)).query(String.class).single();
	}

	@Override
	@Transactional(readOnly = true)
	public Optional<Question> corrected(GmId gm, Scope scope, Question question) {
		var shelves = shelves(gm, scope);
		if (shelves.isEmpty()) {
			return Optional.empty();
		}
		var files = shelves.stream().flatMap(shelf -> Arrays.stream(shelf.files())).toArray(UUID[]::new);
		var words = question.words().stream().flatMap(word -> isKnown(word, shelves) ? Stream.of(word) : closest(word, files).stream()).toList();
		return words.equals(question.words()) ? Optional.empty() : Optional.of(question.with(words));
	}

	/** The list of words answers at once, and the text only has to when a word stands there with another ending. Counting makes PostgreSQL use the index, where EXISTS reads all passages. */
	private boolean isKnown(String word, List<Shelf> shelves) {
		return shelves.stream().anyMatch(shelf -> jdbc.sql("""
				SELECT numnode(plainto_tsquery((:configuration || '_asked')::regconfig, :word)) = 0
				  OR EXISTS (SELECT 1 FROM bookshelf.word WHERE file_id = ANY(:files) AND word = lower(unaccent(:word)))
				  OR 0 < (SELECT count(*) FROM bookshelf.passage
				    WHERE file_id = ANY(:files) AND search @@ (plainto_tsquery(:configuration::regconfig, :word) && :shelf::tsquery))""")
				.param("configuration", shelf.configuration()).param("word", word).param("files", shelf.files()).param("shelf", shelf.query()).query(Boolean.class).single());
	}

	/** Compares only words that begin or end alike, because nearly every typing error leaves one end as it is and comparing takes time. */
	private Optional<String> closest(String word, UUID[] files) {
		record Known(String word, String shown) {
		}
		var plain = jdbc.sql("SELECT lower(unaccent(:word))").param("word", word).query(String.class).single();
		var similar = jdbc.sql("""
				SELECT word, min(shown) AS shown FROM bookshelf.word WHERE file_id = ANY(:files) AND length(word) BETWEEN :shortest AND :longest
				  AND CASE WHEN left(word, 1) = left(:word, 1) OR right(word, 1) = right(:word, 1) THEN similarity(word, :word) >= 0.2 ELSE false END
				GROUP BY word ORDER BY similarity(word, :word) DESC, word LIMIT 80""")
				.param("word", plain).param("files", files).param("shortest", plain.length() - Spelling.mostErrors(plain)).param("longest", plain.length() + Spelling.mostErrors(plain))
				.query((row, _) -> new Known(row.getString("word"), row.getString("shown"))).list();
		var shown = similar.stream().collect(Collectors.toMap(Known::word, Known::shown));
		return Spelling.closest(plain, similar.stream().map(Known::word).toList()).map(shown::get);
	}

	@Override
	public Optional<PageView> page(GmId gm, GameKey game, UUID book, int page) {
		var at = jdbc.sql("""
				SELECT b.id AS book_id, b.title AS book, g.number AS page, g.printed FROM bookshelf.book b
				JOIN bookshelf.page g ON g.file_id = b.file_id AND g.number = :page
				WHERE b.id = :book AND b.gm_id = :gm AND b.game = :game""")
				.param("page", page).param("book", book).param("gm", gm.value()).param("game", game.value()).query((row, _) -> at(row)).optional();
		return at.map(place -> new PageView(place, jdbc.sql(MY_PASSAGES + " WHERE b.id = :book AND p.page = :page ORDER BY p.position")
				.param("gm", gm.value()).param("game", game.value()).param("book", book).param("page", page).query(this::passage).list()));
	}

	@Override
	@Transactional(readOnly = true)
	public List<PageView> pages(GmId gm, GameKey game, UUID book, int from, int to) {
		return IntStream.rangeClosed(from, to).mapToObj(page -> page(gm, game, book, page)).flatMap(Optional::stream).toList();
	}

	@Override
	public List<PassageView> passages(GmId gm, GameKey game, Collection<UUID> ids) {
		return jdbc.sql(MY_PASSAGES + " JOIN unnest(:ids::uuid[]) WITH ORDINALITY AS wanted (id, position) ON wanted.id = p.id ORDER BY wanted.position")
				.param("gm", gm.value()).param("game", game.value()).param("ids", ids.toArray(UUID[]::new)).query(this::passage).list();
	}

	private PassageView passage(ResultSet row, int number) throws SQLException {
		var cells = row.getString("cells") == null ? List.<List<String>>of() : Stream.of(json.read(row, "cells", String[][].class)).map(List::of).toList();
		return new PassageView(row.getObject("id", UUID.class), at(row), PassageKind.valueOf(row.getString("kind")), row.getString("heading"),
				texts(row, "path"), row.getString("text"), cells);
	}

	@Override
	@Transactional(readOnly = true)
	public List<Spot> spots(GmId gm, UUID book, int page, Question question) {
		return jdbc.sql("SELECT game FROM bookshelf.book WHERE id = :book AND gm_id = :gm").param("book", book).param("gm", gm.value())
				.query(String.class).optional().stream()
				.flatMap(game -> shelves(gm, new Scope(new GameKey(game), book)).stream())
				.flatMap(shelf -> spots(gm, book, page, Terms.of(question, shelf.configuration(), shelf.files(), jdbc), shelf).stream()).toList();
	}

	private List<Spot> spots(GmId gm, UUID book, int page, Terms terms, Shelf shelf) {
		if (terms.isEmpty()) {
			return List.of();
		}
		var spots = jdbc.sql("""
				SELECT p.spots[4 * w.position - 3] AS x, p.spots[4 * w.position - 2] AS y, p.spots[4 * w.position - 1] AS width, p.spots[4 * w.position] AS height
				FROM bookshelf.book b JOIN bookshelf.page p ON p.file_id = b.file_id AND p.number = :page
				CROSS JOIN LATERAL unnest(p.words) WITH ORDINALITY AS w (word, position)
				WHERE b.id = :book AND b.gm_id = :gm AND to_tsvector(:configuration::regconfig, w.word) @@ :query::tsquery
				ORDER BY w.position""")
				.param("page", page).param("book", book).param("gm", gm.value()).param("configuration", shelf.configuration()).param("query", terms.any())
				.query((row, _) -> new Spot(row.getInt("x"), row.getInt("y"), row.getInt("width"), row.getInt("height"))).list();
		return Spot.joined(spots);
	}

	@Override
	public List<PageRef> printed(GmId gm, UUID book) {
		return jdbc.sql("""
				SELECT b.id AS book_id, b.title AS book, g.number AS page, g.printed FROM bookshelf.book b
				JOIN bookshelf.page g ON g.file_id = b.file_id AND g.printed IS NOT NULL WHERE b.id = :book AND b.gm_id = :gm""")
				.param("book", book).param("gm", gm.value()).query((row, _) -> at(row)).list();
	}

	@Override
	public List<Entry> headings(GmId gm, UUID book, int most) {
		return jdbc.sql("""
				SELECT p.heading, cardinality(p.path) AS depth, p.page FROM bookshelf.book b JOIN bookshelf.passage p ON p.file_id = b.file_id
				WHERE b.id = :book AND b.gm_id = :gm AND p.starts AND NOT p.listing AND p.kind <> 'TABLE' AND cardinality(p.path) < 3
				ORDER BY p.page, p.position LIMIT :most""")
				.param("book", book).param("gm", gm.value()).param("most", most)
				.query((row, _) -> new Entry(row.getString("heading"), row.getInt("depth"), row.getInt("page"))).list();
	}

	private static PageRef at(ResultSet row) throws SQLException {
		return new PageRef(row.getObject("book_id", UUID.class), row.getString("book"), row.getInt("page"), row.getString("printed"));
	}

	private static List<String> texts(ResultSet row, String column) throws SQLException {
		return List.of((String[]) row.getArray(column).getArray());
	}
}
