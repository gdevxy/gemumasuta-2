package ch.gdevxy.gemumasuta.assistant.adapter.in.web;

import ch.gdevxy.gemumasuta.assistant.domain.DailyLimitReachedException;
import ch.gdevxy.gemumasuta.assistant.domain.TooMuchAtOnceException;
import ch.gdevxy.gemumasuta.assistant.domain.WriterUnavailableException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
class AssistantProblems {

	@ExceptionHandler
	ProblemDetail handle(WriterUnavailableException e) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
	}

	@ExceptionHandler({DailyLimitReachedException.class, TooMuchAtOnceException.class})
	ProblemDetail tooMany(RuntimeException e) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, e.getMessage());
	}
}
