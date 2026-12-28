package ch.gdevxy.gemumasuta.script.adapter.out.persistence;

import ch.gdevxy.gemumasuta.script.SessionId;
import ch.gdevxy.gemumasuta.script.domain.Scene;
import ch.gdevxy.gemumasuta.script.domain.Scenes;
import ch.gdevxy.gemumasuta.script.domain.Session;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.persistence.JsonColumns;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
class JdbcScenes implements Scenes {

	private final JdbcClient jdbc;
	private final JsonColumns json;

	@Override
	public List<Scene> of(Session session) {
		return jdbc.sql("SELECT * FROM script.scene WHERE session_id = :session AND owner_id = :owner")
				.param("session", session.id().value()).param("owner", session.owner().value())
				.query(this::read).stream()
				.sorted(Comparator.comparingInt(scene -> session.sceneOrder().indexOf(scene.id())))
				.toList();
	}

	@Override
	public Optional<Scene> lock(Session session, UUID id) {
		return jdbc.sql("SELECT * FROM script.scene WHERE id = :id AND session_id = :session AND owner_id = :owner FOR UPDATE")
				.param("id", id).param("session", session.id().value()).param("owner", session.owner().value())
				.query(this::read).optional();
	}

	@Override
	public void add(Scene scene) {
		jdbc.sql("INSERT INTO script.scene (id, owner_id, session_id, content, picture_id, version) VALUES (:id, :owner, :session, :content, :picture, :version)")
				.param("id", scene.id()).param("owner", scene.owner().value()).param("session", scene.session().value())
				.param("content", json.write(StoredScene.of(scene.text()))).param("picture", scene.picture()).param("version", scene.version())
				.update();
	}

	@Override
	public void update(Scene scene) {
		jdbc.sql("UPDATE script.scene SET content = :content, picture_id = :picture, version = :version WHERE id = :id AND owner_id = :owner")
				.param("content", json.write(StoredScene.of(scene.text()))).param("picture", scene.picture()).param("version", scene.version())
				.param("id", scene.id()).param("owner", scene.owner().value())
				.update();
	}

	@Override
	public void remove(Scene scene) {
		jdbc.sql("DELETE FROM script.scene WHERE id = :id AND owner_id = :owner")
				.param("id", scene.id()).param("owner", scene.owner().value())
				.update();
	}

	private Scene read(ResultSet row, int index) throws SQLException {
		return new Scene(row.getObject("id", UUID.class), new GmId(row.getObject("owner_id", UUID.class)),
				new SessionId(row.getObject("session_id", UUID.class)), json.read(row, "content", StoredScene.class).toText(),
				row.getObject("picture_id", UUID.class), row.getLong("version"));
	}
}
