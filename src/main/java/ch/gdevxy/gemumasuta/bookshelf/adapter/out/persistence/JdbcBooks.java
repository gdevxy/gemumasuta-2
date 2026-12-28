package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.BookKind;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookState;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookWords;
import ch.gdevxy.gemumasuta.bookshelf.domain.Books;
import ch.gdevxy.gemumasuta.bookshelf.domain.Fingerprint;
import ch.gdevxy.gemumasuta.bookshelf.domain.ShelvedBook;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcBooks implements Books {

	private static final String SHELVED = """
			SELECT b.*, f.language AS spoken, f.size, f.sha256, f.pages, f.read, f.state, coalesce(f.cover, false) AS cover
			FROM bookshelf.book b JOIN bookshelf.file f ON f.id = b.file_id
			WHERE b.gm_id = :gm""";
	private static final String IN_ORDER = " ORDER BY b.game, lower(b.title), b.added_at";

	private final JdbcClient jdbc;

	@Override
	public List<ShelvedBook> of(GmId gm) {
		return jdbc.sql(SHELVED + IN_ORDER).param("gm", gm.value()).query(JdbcBooks::book).list();
	}

	@Override
	public List<ShelvedBook> of(GmId gm, GameKey game) {
		return jdbc.sql(SHELVED + " AND b.game = :game" + IN_ORDER).param("gm", gm.value()).param("game", game.value()).query(JdbcBooks::book).list();
	}

	@Override
	public Optional<ShelvedBook> find(GmId gm, UUID id) {
		return jdbc.sql(SHELVED + " AND b.id = :id").param("gm", gm.value()).param("id", id).query(JdbcBooks::book).optional();
	}

	@Override
	public Optional<ShelvedBook> broughtBy(GmId gm, UUID upload) {
		return jdbc.sql(SHELVED + " AND b.upload_id = :upload").param("gm", gm.value()).param("upload", upload).query(JdbcBooks::book).optional();
	}

	@Override
	public boolean has(GmId gm, Fingerprint fingerprint) {
		return jdbc.sql("""
				SELECT EXISTS (SELECT 1 FROM bookshelf.book b JOIN bookshelf.file f ON f.id = b.file_id
				WHERE b.gm_id = :gm AND f.sha256 = :sha256)""")
				.param("gm", gm.value()).param("sha256", fingerprint.sha256()).query(Boolean.class).single();
	}

	@Override
	public int count(GmId gm) {
		return jdbc.sql("SELECT count(*) FROM bookshelf.book WHERE gm_id = :gm").param("gm", gm.value()).query(Integer.class).single();
	}

	@Override
	public long bytes(GmId gm) {
		return jdbc.sql("SELECT coalesce(sum(f.size), 0) FROM bookshelf.book b JOIN bookshelf.file f ON f.id = b.file_id WHERE b.gm_id = :gm")
				.param("gm", gm.value()).query(Long.class).single();
	}

	@Override
	public void reserve(GmId gm) {
		jdbc.sql("SELECT pg_advisory_xact_lock(hashtextextended('bookshelf ' || :gm, 0))").param("gm", gm.value().toString())
				.query((row, _) -> true).single();
	}

	@Override
	public boolean add(GmId gm, UUID id, UUID file, UUID upload, BookWords words) {
		return jdbc.sql("""
				INSERT INTO bookshelf.book (id, gm_id, file_id, upload_id, game, title, kind, language)
				VALUES (:id, :gm, :file, :upload, :game, :title, :kind, :language) ON CONFLICT DO NOTHING""")
				.param("id", id).param("gm", gm.value()).param("file", file).param("upload", upload).params(WordColumns.of(words)).update() == 1;
	}

	@Override
	public boolean revise(GmId gm, UUID id, BookWords words) {
		return jdbc.sql("UPDATE bookshelf.book SET game = :game, title = :title, kind = :kind, language = :language WHERE id = :id AND gm_id = :gm")
				.param("id", id).param("gm", gm.value()).params(WordColumns.of(words)).update() == 1;
	}

	@Override
	public boolean stopAt(GmId gm, UUID id, int page) {
		return jdbc.sql("UPDATE bookshelf.book SET place = :page WHERE id = :id AND gm_id = :gm")
				.param("page", page).param("id", id).param("gm", gm.value()).update() == 1;
	}

	@Override
	public void remove(GmId gm, UUID id) {
		jdbc.sql("DELETE FROM bookshelf.book WHERE id = :id AND gm_id = :gm").param("id", id).param("gm", gm.value()).update();
	}

	@Override
	public List<PageRef> find(GmId gm, List<Place> places) {
		return jdbc.sql("""
				SELECT b.id, b.title, wanted.page, p.printed
				FROM unnest(:books::uuid[], :pages::int[]) WITH ORDINALITY AS wanted (book, page, position)
				JOIN bookshelf.book b ON b.id = wanted.book AND b.gm_id = :gm
				JOIN bookshelf.file f ON f.id = b.file_id AND wanted.page BETWEEN 1 AND f.pages
				LEFT JOIN bookshelf.page p ON p.file_id = b.file_id AND p.number = wanted.page
				ORDER BY wanted.position""")
				.param("gm", gm.value())
				.param("books", places.stream().map(Place::book).toArray(UUID[]::new))
				.param("pages", places.stream().map(Place::page).toArray(Integer[]::new))
				.query((row, _) -> new PageRef(row.getObject("id", UUID.class), row.getString("title"), row.getInt("page"), row.getString("printed")))
				.list();
	}

	private static ShelvedBook book(ResultSet row, int number) throws SQLException {
		var words = new BookWords(new GameKey(row.getString("game")), row.getString("title"), BookKind.valueOf(row.getString("kind")),
				WordColumns.language(row.getString("language")));
		return new ShelvedBook(row.getObject("id", UUID.class), row.getObject("file_id", UUID.class), words, WordColumns.language(row.getString("spoken")),
				row.getLong("size"), row.getString("sha256"), row.getInt("pages"), row.getInt("read"), BookState.valueOf(row.getString("state")),
				row.getInt("place"), row.getBoolean("cover"), row.getObject("added_at", OffsetDateTime.class).toInstant());
	}
}
