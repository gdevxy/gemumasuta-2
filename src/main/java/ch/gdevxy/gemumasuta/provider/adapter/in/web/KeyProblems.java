package ch.gdevxy.gemumasuta.provider.adapter.in.web;

import ch.gdevxy.gemumasuta.provider.domain.KeyNotTriedException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
class KeyProblems {

	@ExceptionHandler
	ProblemDetail handle(KeyNotTriedException e) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
	}
}
