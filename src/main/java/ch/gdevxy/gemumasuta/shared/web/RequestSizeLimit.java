package ch.gdevxy.gemumasuta.shared.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Stops reading a body that is larger than anything the application asks for, whether or not it said so beforehand. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class RequestSizeLimit extends OncePerRequestFilter {

	static final int LARGEST = 10 * 1024 * 1024;

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
		if (request.getContentLengthLong() > LARGEST) {
			response.setStatus(HttpStatus.CONTENT_TOO_LARGE.value());
			return;
		}
		chain.doFilter(request.getContentLengthLong() < 0 ? new Counted(request) : request, response);
	}

	private static class Counted extends HttpServletRequestWrapper {

		private ServletInputStream body;

		Counted(HttpServletRequest request) {
			super(request);
		}

		@Override
		public ServletInputStream getInputStream() throws IOException {
			if (body == null) {
				body = new CountedBody(super.getInputStream());
			}
			return body;
		}
	}

	private static class CountedBody extends ServletInputStream {

		private final ServletInputStream body;
		private long read;

		CountedBody(ServletInputStream body) {
			this.body = body;
		}

		@Override
		public int read() throws IOException {
			int next = body.read();
			count(next < 0 ? 0 : 1);
			return next;
		}

		@Override
		public int read(byte[] target, int offset, int length) throws IOException {
			int count = body.read(target, offset, length);
			count(Math.max(0, count));
			return count;
		}

		private void count(int more) throws IOException {
			read += more;
			if (read > LARGEST) {
				throw new IOException("The request is larger than " + LARGEST + " bytes");
			}
		}

		@Override
		public boolean isFinished() {
			return body.isFinished();
		}

		@Override
		public boolean isReady() {
			return body.isReady();
		}

		@Override
		public void setReadListener(ReadListener listener) {
			body.setReadListener(listener);
		}
	}
}
