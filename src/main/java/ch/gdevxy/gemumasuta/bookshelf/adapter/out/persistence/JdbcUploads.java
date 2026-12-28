package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.BookKind;
import ch.gdevxy.gemumasuta.bookshelf.domain.BookWords;
import ch.gdevxy.gemumasuta.bookshelf.domain.Fingerprint;
import ch.gdevxy.gemumasuta.bookshelf.domain.Pieces;
import ch.gdevxy.gemumasuta.bookshelf.domain.Upload;
import ch.gdevxy.gemumasuta.bookshelf.domain.Uploads;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@RequiredArgsConstructor
class JdbcUploads implements Uploads {

	private static final String ALL = """
			SELECT u.*,
			  ARRAY(SELECT number FROM bookshelf.upload_piece WHERE upload_id = u.id AND NOT proof) AS stored,
			  ARRAY(SELECT number FROM bookshelf.upload_piece WHERE upload_id = u.id AND proof) AS proven
			FROM bookshelf.upload u""";
	private static final String MINE = ALL + " WHERE u.gm_id = :gm";

	private final JdbcClient jdbc;

	@Override
	public List<Upload> of(GmId gm) {
		return jdbc.sql(MINE + " ORDER BY u.began_at, u.id").param("gm", gm.value()).query(JdbcUploads::upload).list();
	}

	@Override
	public Optional<Upload> find(GmId gm, UUID id) {
		return jdbc.sql(MINE + " AND u.id = :id").param("gm", gm.value()).param("id", id).query(JdbcUploads::upload).optional();
	}

	@Override
	public Optional<Upload> find(GmId gm, Fingerprint fingerprint, Pieces pieces) {
		return jdbc.sql(MINE + " AND u.sha256 = :sha256 AND u.size = :size").param("gm", gm.value())
				.param("sha256", fingerprint.sha256()).param("size", pieces.size()).query(JdbcUploads::upload).optional();
	}

	@Override
	public int count(GmId gm) {
		return jdbc.sql("SELECT count(*) FROM bookshelf.upload WHERE gm_id = :gm").param("gm", gm.value()).query(Integer.class).single();
	}

	@Override
	public long bytes(GmId gm) {
		return jdbc.sql("SELECT coalesce(sum(size), 0) FROM bookshelf.upload WHERE gm_id = :gm").param("gm", gm.value()).query(Long.class).single();
	}

	@Override
	public void add(Upload upload) {
		jdbc.sql("""
				INSERT INTO bookshelf.upload (id, gm_id, file_id, known_file, asked_for, sha256, size, game, title, kind, language, began_at, touched_at)
				VALUES (:id, :gm, :file, (SELECT id FROM bookshelf.file WHERE id = :known FOR KEY SHARE), :askedFor, :sha256, :size,
				  :game, :title, :kind, :language, :since, :since)""")
				.param("id", upload.id()).param("gm", upload.gm().value()).param("file", upload.file()).param("known", upload.knownFile())
				.param("askedFor", upload.askedFor().toArray(Integer[]::new)).param("sha256", upload.fingerprint().sha256())
				.param("size", upload.pieces().size()).param("since", upload.since().atOffset(ZoneOffset.UTC))
				.params(WordColumns.of(upload.words())).update();
	}

	@Override
	public void revise(Upload upload, BookWords words) {
		jdbc.sql("""
				UPDATE bookshelf.upload SET game = :game, title = :title, kind = :kind, language = :language, touched_at = now()
				WHERE id = :id AND gm_id = :gm""")
				.param("id", upload.id()).param("gm", upload.gm().value()).params(WordColumns.of(words)).update();
	}

	@Override
	public boolean keepHandle(Upload upload, String handle) {
		return jdbc.sql("UPDATE bookshelf.upload SET handle = :handle WHERE id = :id AND gm_id = :gm AND handle IS NULL")
				.param("handle", handle).param("id", upload.id()).param("gm", upload.gm().value()).update() == 1;
	}

	@Override
	@Transactional
	public void arrived(Upload upload, int piece, boolean proof) {
		try {
			jdbc.sql("INSERT INTO bookshelf.upload_piece (upload_id, number, proof) VALUES (:id, :piece, :proof) ON CONFLICT DO NOTHING")
					.param("id", upload.id()).param("piece", piece).param("proof", proof).update();
			jdbc.sql("UPDATE bookshelf.upload SET touched_at = now() WHERE id = :id").param("id", upload.id()).update();
		} catch (DataIntegrityViolationException _) {
			throw new NotFoundException("Upload");
		}
	}

	@Override
	public boolean beginFinishing(Upload upload, UUID turn, Duration patience) {
		return jdbc.sql("""
				UPDATE bookshelf.upload SET finishing_turn = :turn, finishing_expires = now() + :patience * interval '1 millisecond'
				WHERE id = :id AND gm_id = :gm AND (finishing_expires IS NULL OR finishing_expires < now())""")
				.param("id", upload.id()).param("gm", upload.gm().value()).param("turn", turn).param("patience", patience.toMillis()).update() == 1;
	}

	@Override
	public boolean goOnFinishing(Upload upload, UUID turn, Duration patience) {
		return jdbc.sql("UPDATE bookshelf.upload SET finishing_expires = now() + :patience * interval '1 millisecond' WHERE id = :id AND finishing_turn = :turn")
				.param("id", upload.id()).param("turn", turn).param("patience", patience.toMillis()).update() == 1;
	}

	@Override
	public void stopFinishing(Upload upload, UUID turn) {
		jdbc.sql("UPDATE bookshelf.upload SET finishing_turn = NULL, finishing_expires = NULL WHERE id = :id AND finishing_turn = :turn")
				.param("id", upload.id()).param("turn", turn).update();
	}

	@Override
	public boolean remove(Upload upload) {
		return jdbc.sql("DELETE FROM bookshelf.upload WHERE id = :id AND gm_id = :gm").param("id", upload.id()).param("gm", upload.gm().value()).update() == 1;
	}

	@Override
	public List<Upload> untouchedSince(Instant moment) {
		return jdbc.sql(ALL + " WHERE u.touched_at < :moment").param("moment", moment.atOffset(ZoneOffset.UTC)).query(JdbcUploads::upload).list();
	}

	private static Upload upload(ResultSet row, int number) throws SQLException {
		return new Upload(row.getObject("id", UUID.class), new GmId(row.getObject("gm_id", UUID.class)),
				new BookWords(new GameKey(row.getString("game")), row.getString("title"), BookKind.valueOf(row.getString("kind")),
						WordColumns.language(row.getString("language"))),
				new Pieces(row.getLong("size")), new Fingerprint(row.getString("sha256")), row.getObject("file_id", UUID.class),
				row.getObject("known_file", UUID.class), List.of(numbers(row, "asked_for")), row.getString("handle"),
				Set.of(numbers(row, "stored")), Set.of(numbers(row, "proven")), row.getObject("began_at", OffsetDateTime.class).toInstant());
	}

	private static Integer[] numbers(ResultSet row, String column) throws SQLException {
		return (Integer[]) row.getArray(column).getArray();
	}
}
