package ch.gdevxy.gemumasuta.identity.domain;

import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface Connections {

	/** Newest first. */
	List<Connection> of(GmId gm);

	/** Empty when it is not theirs, or was answered. */
	Optional<Question> question(GmId gm, String state);

	/** Empty when the access has expired or its connection has ended. Notes the use, at most once a minute. */
	Optional<Connection> using(String accessToken);

	/** Part of the answer to a question, and without effect once it was answered. */
	void answerBooks(GmId gm, String state, boolean books);

	/** Counts at once, also for access that was issued before. Empty when there is no such connection of this game master. */
	Optional<Connection> allowBooks(GmId gm, UUID connection, boolean books);

	/** @return false when there is no such connection of this game master */
	boolean end(GmId gm, UUID connection);

	void endAll(GmId gm);

	/** Removes what expired, spent tokens included, and registrations older than a day that never became a connection. */
	void cleanUp();
}
