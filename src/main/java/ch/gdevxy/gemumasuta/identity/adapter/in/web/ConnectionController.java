package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.domain.Connection;
import ch.gdevxy.gemumasuta.identity.domain.Connections;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
class ConnectionController {

	static final String CONTINUE = "/oauth2/continue";

	private final Connections connections;

	@GetMapping("/api/connections")
	List<ConnectionResponse> all(GmId gm) {
		return connections.of(gm).stream().map(ConnectionResponse::of).toList();
	}

	@GetMapping("/api/connections/question")
	QuestionResponse question(GmId gm, @RequestParam String state) {
		return connections.question(gm, state)
				.map(question -> new QuestionResponse(question.assistant(), question.host(), question.onThisComputer()))
				.orElseThrow(() -> new NotFoundException("Question"));
	}

	@DeleteMapping("/api/connections/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void remove(GmId gm, @PathVariable UUID id) {
		if (!connections.end(gm, id)) {
			throw new NotFoundException("Connection");
		}
	}

	@GetMapping(CONTINUE)
	void goOn(HttpServletRequest request, HttpServletResponse response) throws IOException {
		response.sendRedirect(ReturnToQuestion.next(request));
	}

	record ConnectionResponse(UUID id, String assistant, String host, Instant since, Instant lastUsed) {

		static ConnectionResponse of(Connection connection) {
			return new ConnectionResponse(connection.id(), connection.assistant(), connection.host(), connection.since(), connection.lastUsed());
		}
	}

	record QuestionResponse(String assistant, String host, boolean onThisComputer) {
	}
}
