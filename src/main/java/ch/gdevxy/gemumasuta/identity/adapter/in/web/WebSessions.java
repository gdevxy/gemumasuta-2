package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.ConversionService;
import org.springframework.core.convert.support.GenericConversionService;
import org.springframework.core.serializer.support.DeserializingConverter;
import org.springframework.core.serializer.support.SerializationFailedException;
import org.springframework.core.serializer.support.SerializingConverter;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.session.web.http.CookieSerializer.CookieValue;

/** Sessions are kept in the database, so that a new version signs nobody out. */
@Slf4j
@Configuration(proxyBeanMethods = false)
class WebSessions {

	private static final Duration SIGNED_IN_STAYS_FOR = Duration.ofDays(30);

	/** Visitors who never sign in keep the short default, so they cannot fill the database. */
	static void keepSignedIn(HttpServletRequest request) {
		request.getSession().setMaxInactiveInterval((int) SIGNED_IN_STAYS_FOR.toSeconds());
	}

	/** The database counts 30 days from the last use, but a browser counts them from when it got the cookie. */
	static void renewCookie(CookieSerializer cookies, HttpServletRequest request, HttpServletResponse response) {
		var session = request.getSession(false);
		if (session != null) {
			cookies.writeCookieValue(new CookieValue(request, response, session.getId()));
		}
	}

	/** What an older version stored and this one cannot read counts as signed out, instead of failing every request. */
	@Bean
	ConversionService springSessionConversionService() {
		var stored = new DeserializingConverter(Thread.currentThread().getContextClassLoader());
		var conversion = new GenericConversionService();
		conversion.addConverter(Object.class, byte[].class, new SerializingConverter());
		conversion.addConverter(byte[].class, Object.class, bytes -> readable(stored, bytes));
		return conversion;
	}

	private static Object readable(DeserializingConverter stored, byte[] bytes) {
		try {
			return stored.convert(bytes);
		} catch (SerializationFailedException e) {
			log.info("A session of an older version cannot be read any more: {}", e.getMostSpecificCause().getClass().getName());
			return null;
		}
	}
}
