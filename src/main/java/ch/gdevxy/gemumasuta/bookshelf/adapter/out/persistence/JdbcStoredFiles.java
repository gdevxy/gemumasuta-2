package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.domain.Bookmark;
import ch.gdevxy.gemumasuta.bookshelf.domain.Fingerprint;
import ch.gdevxy.gemumasuta.bookshelf.domain.Pieces;
import ch.gdevxy.gemumasuta.bookshelf.domain.StoredFiles;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@RequiredArgsConstructor
class JdbcStoredFiles implements StoredFiles {

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public Optional<UUID> find(Fingerprint fingerprint, Pieces pieces) {
		return jdbc.sql("SELECT id FROM bookshelf.file WHERE sha256 = :sha256 AND size = :size")
				.param("sha256", fingerprint.sha256()).param("size", pieces.size()).query(UUID.class).optional();
	}

	@Override
	public boolean hold(UUID file) {
		return jdbc.sql("SELECT id FROM bookshelf.file WHERE id = :id FOR KEY SHARE").param("id", file).query(UUID.class).optional().isPresent();
	}

	@Override
	public boolean add(UUID file, Fingerprint fingerprint, Pieces pieces, int pages, List<Bookmark> bookmarks) {
		return jdbc.sql("""
				INSERT INTO bookshelf.file (id, sha256, size, pages, bookmarks, state)
				VALUES (:id, :sha256, :size, :pages, :bookmarks, 'READING') ON CONFLICT DO NOTHING""")
				.param("id", file).param("sha256", fingerprint.sha256()).param("size", pieces.size()).param("pages", pages)
				.param("bookmarks", json.write(bookmarks)).update() == 1;
	}

	@Override
	public List<Bookmark> bookmarks(UUID file) {
		return jdbc.sql("SELECT bookmarks FROM bookshelf.file WHERE id = :id").param("id", file)
				.query((row, _) -> List.of(json.read(row, "bookmarks", Bookmark[].class))).optional().orElse(List.of());
	}

	/** Looks for owners only after the lock is held, when everybody who was adding the file is done. */
	@Override
	public boolean removeWithoutOwner(UUID file) {
		jdbc.sql("SELECT id FROM bookshelf.file WHERE id = :id FOR UPDATE").param("id", file).query(UUID.class).optional();
		return jdbc.sql("DELETE FROM bookshelf.file WHERE id = :id AND NOT EXISTS (SELECT 1 FROM bookshelf.book WHERE file_id = :id)")
				.param("id", file).update() == 1;
	}

	@Override
	public void discard(Discarded file) {
		jdbc.sql("""
				INSERT INTO bookshelf.discarded (file_id, handle)
				SELECT :id::uuid, :handle::text WHERE NOT EXISTS (SELECT 1 FROM bookshelf.file WHERE id = :id)
				ON CONFLICT (file_id) DO UPDATE SET handle = coalesce(excluded.handle, bookshelf.discarded.handle),
				  deleted = false, may_arrive_until = excluded.may_arrive_until""")
				.param("id", file.file()).param("handle", file.handle()).update();
	}

	@Override
	public List<Discarded> discarded() {
		return discarded("SELECT * FROM bookshelf.discarded WHERE NOT deleted");
	}

	@Override
	public List<Discarded> allDiscarded() {
		return discarded("SELECT * FROM bookshelf.discarded");
	}

	private List<Discarded> discarded(String sql) {
		return jdbc.sql(sql)
				.query((row, _) -> new Discarded(row.getObject("file_id", UUID.class), row.getString("handle"))).list();
	}

	@Override
	@Transactional
	public void forget(Discarded file, Instant now) {
		jdbc.sql("DELETE FROM bookshelf.discarded WHERE file_id = :id AND may_arrive_until < :now")
				.param("id", file.file()).param("now", now.atOffset(ZoneOffset.UTC)).update();
		jdbc.sql("UPDATE bookshelf.discarded SET deleted = true WHERE file_id = :id").param("id", file.file()).update();
	}
}
