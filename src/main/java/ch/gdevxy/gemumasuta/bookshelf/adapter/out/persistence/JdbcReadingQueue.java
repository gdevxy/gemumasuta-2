package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.domain.ReadingQueue;
import ch.gdevxy.gemumasuta.bookshelf.domain.Turn;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Heading;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PagePassage;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Spot;
import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@RequiredArgsConstructor
class JdbcReadingQueue implements ReadingQueue {

	private static final String FREE = "f.state = 'READING' AND (f.turn_expires IS NULL OR f.turn_expires < now())";
	private static final Pattern NO_LETTERS = Pattern.compile("[^\\p{L}\\p{M}]+");
	private static final int LONGEST_WORD = 40;
	private static final String MINE = " WHERE id = :file AND turn = :turn AND state = 'READING'";

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public Optional<Turn> next(Duration patience) {
		return jdbc.sql("""
				UPDATE bookshelf.file SET turn = gen_random_uuid(), turn_began = clock_timestamp(), turn_expires = now() + :patience * interval '1 second'
				WHERE id = (
				  SELECT f.id FROM bookshelf.file f WHERE %s
				  ORDER BY (
				    SELECT max(other.turn_began) FROM bookshelf.book owned
				    JOIN bookshelf.book beside ON beside.gm_id = owned.gm_id
				    JOIN bookshelf.file other ON other.id = beside.file_id
				    WHERE owned.file_id = f.id) NULLS FIRST, f.turn_began NULLS FIRST, f.added_at
				  LIMIT 1 FOR UPDATE SKIP LOCKED)
				RETURNING *""".formatted(FREE))
				.param("patience", patience.toSeconds()).query((row, _) -> turn(row)).optional();
	}

	@Override
	public Optional<Duration> untilNext() {
		return jdbc.sql("""
				SELECT ceil(extract(epoch FROM greatest(min(coalesce(turn_expires, now())) - now(), interval '0')) * 1000)::bigint
				FROM bookshelf.file WHERE state = 'READING' HAVING count(*) > 0""")
				.query((row, _) -> Duration.ofMillis(row.getLong(1))).optional();
	}

	private Turn turn(ResultSet row) throws SQLException {
		return new Turn(row.getObject("turn", UUID.class), row.getObject("id", UUID.class), row.getLong("size"), row.getInt("pages"), row.getInt("read"),
				row.getInt("attempts"), row.getInt("given_up"), List.of(json.read(row, "path", Heading[].class)), row.getObject("cover") != null);
	}

	@Override
	public boolean othersWait(Turn turn) {
		return jdbc.sql("SELECT EXISTS (SELECT 1 FROM bookshelf.file f WHERE %s AND f.id <> :file)".formatted(FREE))
				.param("file", turn.file()).query(Boolean.class).single();
	}

	@Override
	public void attempt(Turn turn) {
		mine("UPDATE bookshelf.file SET attempts = attempts + 1", turn).update();
	}

	@Override
	public void speaks(Turn turn, Language language) {
		mine("UPDATE bookshelf.file SET language = coalesce(language, :language)", turn).param("language", language.code()).update();
	}

	@Override
	public void hasCover(Turn turn, boolean cover) {
		mine("UPDATE bookshelf.file SET cover = :cover", turn).param("cover", cover).update();
	}

	@Override
	@Transactional
	public boolean done(Turn turn, PageText page, boolean givenUp, Duration patience) {
		var language = mine("""
				UPDATE bookshelf.file SET read = :page, path = :path, attempts = 0, given_up = given_up + :givenUp,
				  turn_expires = now() + :patience * interval '1 second'""", turn, "RETURNING coalesce(language, 'plain')")
				.param("page", page.number()).param("path", json.write(page.path())).param("givenUp", givenUp ? 1 : 0)
				.param("patience", patience.toSeconds()).query(String.class).optional();
		language.ifPresent(spoken -> store(turn.file(), page, "bookshelf." + spoken));
		return language.isPresent();
	}

	private void store(UUID file, PageText page, String configuration) {
		jdbc.sql("DELETE FROM bookshelf.page WHERE file_id = :file AND number = :page").param("file", file).param("page", page.number()).update();
		jdbc.sql("INSERT INTO bookshelf.page (file_id, number, printed, letters, words, spots) VALUES (:file, :page, :printed, :letters, :words, :spots::smallint[])")
				.param("file", file).param("page", page.number()).param("printed", page.printed(), Types.VARCHAR).param("letters", page.letters())
				.param("words", page.words().stream().map(PageText.PlacedWord::text).toArray(String[]::new))
				.param("spots", numbers(page.words().stream().map(PageText.PlacedWord::spot))).update();
		int position = 0;
		for (var passage : page.passages()) {
			store(file, page.number(), position++, passage, configuration);
		}
		jdbc.sql("""
				INSERT INTO bookshelf.word (file_id, word, shown)
				SELECT :file, unaccent(shown), min(shown) FROM unnest(:words::text[]) AS shown GROUP BY unaccent(shown) ORDER BY 2
				ON CONFLICT DO NOTHING""")
				.param("file", file).param("words", differentWords(page)).update();
	}

	private static String[] differentWords(PageText page) {
		return page.words().stream().flatMap(word -> NO_LETTERS.splitAsStream(word.text().toLowerCase(Locale.ROOT)))
				.filter(word -> word.length() > 2 && word.length() <= LONGEST_WORD).distinct().toArray(String[]::new);
	}

	private void store(UUID file, int page, int position, PagePassage passage, String configuration) {
		jdbc.sql("""
				INSERT INTO bookshelf.passage (id, file_id, page, position, kind, heading, path, starts, listing, text, cells, spot, title, search)
				VALUES (gen_random_uuid(), :file, :page, :position, :kind, :heading, :path, :starts, :listing, :text, :cells, :spot::smallint[],
				  to_tsvector(:configuration::regconfig, :heading),
				  setweight(to_tsvector(:configuration::regconfig, :heading), CASE WHEN :starts THEN 'A' ELSE 'B' END::"char")
				    || setweight(to_tsvector(:configuration::regconfig, :above), 'C')
				    || setweight(to_tsvector(:configuration::regconfig, :text), 'D')
				    || array_to_tsvector(ARRAY[:file::text]))""")
				.param("file", file).param("page", page).param("position", position).param("kind", passage.kind().name())
				.param("heading", passage.heading()).param("path", passage.path().toArray(String[]::new)).param("starts", passage.starts())
				.param("listing", passage.listing()).param("text", passage.text())
				.param("cells", passage.rows().isEmpty() ? null : json.write(passage.rows()))
				.param("spot", numbers(Stream.of(passage.spot()))).param("above", String.join(" ", passage.path()))
				.param("configuration", configuration).update();
	}

	private static Integer[] numbers(Stream<Spot> spots) {
		return spots.filter(Objects::nonNull).flatMap(spot -> Stream.of(spot.x(), spot.y(), spot.width(), spot.height())).toArray(Integer[]::new);
	}

	@Override
	public boolean isGone(Turn turn) {
		return !jdbc.sql("SELECT EXISTS (SELECT 1 FROM bookshelf.file WHERE id = :file)").param("file", turn.file()).query(Boolean.class).single();
	}

	@Override
	public void giveUp(Turn turn) {
		mine("UPDATE bookshelf.file SET state = 'FAILED'", turn).update();
	}

	@Override
	public void finish(Turn turn) {
		mine("""
				UPDATE bookshelf.file SET state = (
				  SELECT CASE WHEN given_up >= pages THEN 'FAILED' WHEN count(*) FILTER (WHERE p.letters >= 40) * 20 < pages THEN 'PICTURES' ELSE 'READY' END
				  FROM bookshelf.page p WHERE p.file_id = :file)""", turn).update();
	}

	@Override
	public void leave(Turn turn, Duration rest) {
		jdbc.sql("UPDATE bookshelf.file SET turn = NULL, turn_expires = now() + :rest * interval '1 second' WHERE id = :file AND turn = :turn")
				.param("rest", rest.toSeconds()).param("file", turn.file()).param("turn", turn.id()).update();
	}

	private JdbcClient.StatementSpec mine(String update, Turn turn) {
		return mine(update, turn, "");
	}

	private JdbcClient.StatementSpec mine(String update, Turn turn, String after) {
		return jdbc.sql(update + MINE + " " + after).param("file", turn.file()).param("turn", turn.id());
	}
}
