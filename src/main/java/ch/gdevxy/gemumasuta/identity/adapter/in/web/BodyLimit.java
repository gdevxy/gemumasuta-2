package ch.gdevxy.gemumasuta.identity.adapter.in.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/** Refuses a body that is too large before anybody makes sense of it. One that does not say its size is read first, and no further than allowed. */
final class BodyLimit extends OncePerRequestFilter {

	private final int largest;

	BodyLimit(int largest) {
		this.largest = largest;
	}

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return HttpMethod.GET.matches(request.getMethod());
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
		if (request.getContentLengthLong() > largest) {
			refuse(response);
		} else if (request.getContentLengthLong() >= 0) {
			chain.doFilter(request, response);
		} else {
			var body = request.getInputStream().readNBytes(largest + 1);
			if (body.length > largest) {
				refuse(response);
			} else {
				chain.doFilter(new AlreadyRead(request, body), response);
			}
		}
	}

	private static void refuse(HttpServletResponse response) {
		response.setStatus(HttpStatus.CONTENT_TOO_LARGE.value());
	}

	/** The server no longer finds the parameters of a form in a body that was read, so they are taken from what was kept. */
	private static final class AlreadyRead extends HttpServletRequestWrapper {

		private final byte[] body;
		private final Map<String, String[]> parameters;
		private final ServletInputStream input;

		AlreadyRead(HttpServletRequest request, byte[] body) {
			super(request);
			this.body = body;
			this.input = new KeptBody(body);
			this.parameters = new LinkedHashMap<>(request.getParameterMap());
			if (isForm(request.getContentType())) {
				addForm();
			}
		}

		private static boolean isForm(@Nullable String type) {
			return type != null && type.toLowerCase(Locale.ROOT).startsWith(MediaType.APPLICATION_FORM_URLENCODED_VALUE);
		}

		private void addForm() {
			for (var pair : StringUtils.tokenizeToStringArray(new String(body, StandardCharsets.UTF_8), "&")) {
				int equals = pair.indexOf('=');
				var name = decoded(equals < 0 ? pair : pair.substring(0, equals));
				var value = equals < 0 ? "" : decoded(pair.substring(equals + 1));
				parameters.merge(name, new String[] {value}, StringUtils::concatenateStringArrays);
			}
		}

		private static String decoded(String text) {
			try {
				return URLDecoder.decode(text, StandardCharsets.UTF_8);
			} catch (IllegalArgumentException _) {
				return "";
			}
		}

		@Override
		public ServletInputStream getInputStream() {
			return input;
		}

		@Override
		public BufferedReader getReader() {
			return new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8));
		}

		@Override
		public @Nullable String getParameter(String name) {
			var values = parameters.get(name);
			return values == null ? null : values[0];
		}

		@Override
		public String @Nullable [] getParameterValues(String name) {
			return parameters.get(name);
		}

		@Override
		public Map<String, String[]> getParameterMap() {
			return Collections.unmodifiableMap(parameters);
		}

		@Override
		public Enumeration<String> getParameterNames() {
			return Collections.enumeration(parameters.keySet());
		}
	}

	private static final class KeptBody extends ServletInputStream {

		private final ByteArrayInputStream body;

		KeptBody(byte[] body) {
			this.body = new ByteArrayInputStream(body);
		}

		@Override
		public int read() {
			return body.read();
		}

		@Override
		public int read(byte[] target, int offset, int length) {
			return body.read(target, offset, length);
		}

		@Override
		public boolean isFinished() {
			return body.available() == 0;
		}

		@Override
		public boolean isReady() {
			return true;
		}

		@Override
		public void setReadListener(ReadListener listener) {
			throw new UnsupportedOperationException("The body is here already");
		}
	}
}
