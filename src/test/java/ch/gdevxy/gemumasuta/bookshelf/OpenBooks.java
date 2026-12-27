package ch.gdevxy.gemumasuta.bookshelf;

import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.Language;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Puts books that are read already on the shelves of other contexts' tests. All text is invented. */
@TestComponent
public class OpenBooks {

	private final JdbcClient jdbc;

	OpenBooks(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public record Text(String heading, PassageKind kind, String text) {
	}

	public static Text text(String heading, String text) {
		return new Text(heading, PassageKind.TEXT, text);
	}

	public static Text creature(String heading, String text) {
		return new Text(heading, PassageKind.CREATURE, text);
	}

	@SafeVarargs
	public final UUID add(GmId gm, GameKey game, Language language, String title, List<Text>... pages) {
		return add(gm, game, language, title, pages.length, pages);
	}

	/** @param length more pages than are given have not been read yet */
	@SafeVarargs
	public final UUID add(GmId gm, GameKey game, Language language, String title, int length, List<Text>... pages) {
		var file = UUID.randomUUID();
		var book = UUID.randomUUID();
		jdbc.sql("""
				INSERT INTO bookshelf.file (id, sha256, size, pages, bookmarks, state, read, language, turn, turn_expires)
				VALUES (:id, :id::text, 10, :pages, '[]', :state, :read, :language, :id, now() + interval '1 day')""")
				.param("id", file).param("pages", length).param("state", length == pages.length ? "READY" : "READING").param("read", pages.length).param("language", language.code()).update();
		jdbc.sql("INSERT INTO bookshelf.book (id, gm_id, file_id, game, title, kind) VALUES (:id, :gm, :file, :game, :title, 'RULES')")
				.param("id", book).param("gm", gm.value()).param("file", file).param("game", game.value()).param("title", title).update();
		for (int page = 1; page <= pages.length; page++) {
			jdbc.sql("INSERT INTO bookshelf.page (file_id, number, printed, letters, words, spots) VALUES (:file, :page, :printed, 100, '{}', '{}')")
					.param("file", file).param("page", page).param("printed", "p" + page).update();
			for (int position = 0; position < pages[page - 1].size(); position++) {
				write(file, language, page, position, pages[page - 1].get(position));
			}
		}
		return book;
	}

	private void write(UUID file, Language language, int page, int position, Text text) {
		jdbc.sql("""
				INSERT INTO bookshelf.passage (id, file_id, page, position, kind, heading, path, starts, listing, text, spot, title, search)
				VALUES (:id, :file, :page, :position, :kind, :heading, '{}', true, false, :text, '{0,0,1,1}', to_tsvector(:words::regconfig, :heading),
				  setweight(to_tsvector(:words::regconfig, :heading), 'A') || setweight(to_tsvector(:words::regconfig, :text), 'D') || array_to_tsvector(ARRAY[:file::text]))""")
				.param("id", UUID.randomUUID()).param("file", file).param("page", page).param("position", position).param("kind", text.kind().name())
				.param("heading", text.heading()).param("text", text.text()).param("words", "bookshelf." + language.code()).update();
		jdbc.sql("""
				INSERT INTO bookshelf.word (file_id, word, shown)
				SELECT DISTINCT ON (lower(unaccent(word))) :file, lower(unaccent(word)), word FROM regexp_split_to_table(:text, '[^[:alnum:]]+') AS word WHERE word <> ''
				ON CONFLICT DO NOTHING""").param("file", file).param("text", text.heading() + " " + text.text()).update();
	}

	public void remove(UUID book) {
		jdbc.sql("DELETE FROM bookshelf.book WHERE id = :id").param("id", book).update();
	}
}
