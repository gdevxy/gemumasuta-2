package ch.gdevxy.gemumasuta.shared.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIOException;

import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RequestSizeLimitTest {

	private final RequestSizeLimit limit = new RequestSizeLimit();
	private final MockHttpServletResponse response = new MockHttpServletResponse();
	private final AtomicInteger received = new AtomicInteger(-1);

	@Test
	void an_announced_giant_is_refused_unread() throws Exception {
		send(body(RequestSizeLimit.LARGEST + 1, true));

		assertThat(response.getStatus()).isEqualTo(413);
		assertThat(received).hasValue(-1);
	}

	@Test
	void an_unannounced_giant_is_cut_off() {
		assertThatIOException().isThrownBy(() -> send(body(RequestSizeLimit.LARGEST + 1, false)));
	}

	@Test
	void everything_else_arrives_whole() throws Exception {
		send(body(RequestSizeLimit.LARGEST, false));
		assertThat(received).hasValue(RequestSizeLimit.LARGEST);

		send(body(3, true));
		assertThat(received).hasValue(3);
	}

	private void send(MockHttpServletRequest request) throws Exception {
		limit.doFilter(request, response, (passed, _) -> received.set(passed.getInputStream().readAllBytes().length));
	}

	private static MockHttpServletRequest body(int size, boolean announced) {
		var request = new MockHttpServletRequest("POST", "/api/campaigns") {
			@Override
			public long getContentLengthLong() {
				return announced ? super.getContentLengthLong() : -1;
			}
		};
		request.setContent(new byte[size]);
		return request;
	}
}
