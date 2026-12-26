package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import ch.gdevxy.gemumasuta.identity.application.AssistantRights;
import ch.gdevxy.gemumasuta.identity.application.IssuedValue;
import jakarta.servlet.http.HttpServletRequest;
import java.util.function.Predicate;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpMethod;
import org.springframework.security.oauth2.core.endpoint.OAuth2ParameterNames;
import org.springframework.web.util.UriComponentsBuilder;

/** Keeps the question of an assistant while the game master signs in. */
final class ReturnToQuestion {

	private static final String STORIES = "/";
	private static final int LONGEST_QUERY = 4096;
	private static final String QUESTION = ReturnToQuestion.class.getName();

	private ReturnToQuestion() {
	}

	/**
	 * Anything but a question or an answer to one is ignored, so nobody can be sent anywhere else. Anybody can ask, so
	 * only what is short is kept.
	 *
	 * @return whether there is something to return to
	 */
	static boolean remember(HttpServletRequest request, Predicate<@Nullable String> knownAssistant) {
		if (!AssistantAccess.AUTHORIZE.equals(request.getRequestURI())) {
			return false;
		}
		var question = HttpMethod.POST.matches(request.getMethod()) ? pageWithTheQuestion(request, knownAssistant) : sameQuestion(request);
		if (question == null) {
			return false;
		}
		request.getSession().setAttribute(QUESTION, question);
		return true;
	}

	private static @Nullable String sameQuestion(HttpServletRequest request) {
		var query = request.getQueryString();
		return query == null || query.length() > LONGEST_QUERY ? null : AssistantAccess.AUTHORIZE + "?" + query;
	}

	/** @return the path to go on at, only once */
	static String next(HttpServletRequest request) {
		var session = request.getSession(false);
		if (session == null || !(session.getAttribute(QUESTION) instanceof String question)) {
			return STORIES;
		}
		session.removeAttribute(QUESTION);
		return question;
	}

	private static @Nullable String pageWithTheQuestion(HttpServletRequest answer, Predicate<@Nullable String> knownAssistant) {
		var clientId = answer.getParameter(OAuth2ParameterNames.CLIENT_ID);
		var state = answer.getParameter(OAuth2ParameterNames.STATE);
		if (!knownAssistant.test(clientId) || !IssuedValue.isPossible(state)) {
			return null;
		}
		return UriComponentsBuilder.fromPath(AssistantAccess.QUESTION_PAGE)
				.queryParam(OAuth2ParameterNames.CLIENT_ID, "{clientId}")
				.queryParam(OAuth2ParameterNames.SCOPE, "{scope}")
				.queryParam(OAuth2ParameterNames.STATE, "{state}")
				.encode()
				.buildAndExpand(clientId, AssistantRights.SCOPE, state)
				.toUriString();
	}
}
