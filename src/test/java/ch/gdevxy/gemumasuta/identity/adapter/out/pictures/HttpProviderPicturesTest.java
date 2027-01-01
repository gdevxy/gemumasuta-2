package ch.gdevxy.gemumasuta.identity.adapter.out.pictures;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class HttpProviderPicturesTest {

	private final HttpProviderPictures pictures = new HttpProviderPictures(_ -> true, Duration.ofSeconds(20));
	private final AtomicInteger asked = new AtomicInteger();
	private HttpServer server;
	private URI address;

	@BeforeEach
	void open() throws IOException {
		server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
		server.start();
		address = URI.create("http://localhost:" + server.getAddress().getPort() + "/nova");
	}

	@AfterEach
	void close() {
		server.stop(0);
	}

	@ParameterizedTest
	@CsvSource({"900, 900, 384", "900, 500, 384", "500, 900, 384", "96, 96, 96", "96, 60, 60"})
	void a_picture_becomes_a_small_square_and_is_never_blown_up(int width, int height, int side) throws IOException {
		answer(200, png(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB)));

		var picture = pictures.read(address).orElseThrow();

		assertThat(picture).startsWith(0xFF, 0xD8, 0xFF);
		var opened = ImageIO.read(new ByteArrayInputStream(picture));
		assertThat(opened.getWidth()).isEqualTo(side);
		assertThat(opened.getHeight()).isEqualTo(side);
	}

	@Test
	void the_middle_of_a_wide_picture_is_kept() throws IOException {
		var wide = new BufferedImage(600, 200, BufferedImage.TYPE_INT_RGB);
		var brush = wide.createGraphics();
		brush.setColor(Color.RED);
		brush.fillRect(0, 0, 600, 200);
		brush.setColor(Color.GREEN);
		brush.fillRect(200, 0, 200, 200);
		brush.dispose();
		answer(200, png(wide));

		var opened = ImageIO.read(new ByteArrayInputStream(pictures.read(address).orElseThrow()));

		for (int x : new int[] {10, 100, 190}) {
			var color = new Color(opened.getRGB(x, 100));
			assertThat(color.getGreen()).isGreaterThan(200);
			assertThat(color.getRed()).isLessThan(60);
		}
	}

	@ParameterizedTest
	@ValueSource(strings = {"", "<html>", "<svg xmlns='http://www.w3.org/2000/svg'/>"})
	void what_is_no_picture_is_refused(String content) {
		answer(200, content.getBytes(StandardCharsets.UTF_8));

		assertThat(pictures.read(address)).isEmpty();
	}

	@Test
	void a_picture_cut_short_is_refused() throws IOException {
		var whole = png(new BufferedImage(300, 300, BufferedImage.TYPE_INT_RGB));
		answer(200, Arrays.copyOf(whole, 40));

		assertThat(pictures.read(address)).isEmpty();
	}

	@Test
	void a_small_file_that_unfolds_into_an_enormous_picture_is_refused() throws IOException {
		answer(200, png(new BufferedImage(5000, 4000, BufferedImage.TYPE_BYTE_BINARY)));

		assertThat(pictures.read(address)).isEmpty();
	}

	@Test
	void an_answer_without_end_is_refused() {
		answer(200, new byte[HttpProviderPictures.LARGEST + 1]);

		assertThat(pictures.read(address)).isEmpty();
	}

	@ParameterizedTest
	@ValueSource(ints = {404, 500})
	void a_picture_that_is_not_there_is_none(int status) throws IOException {
		answer(status, png(new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB)));

		assertThat(pictures.read(address)).isEmpty();
	}

	@Test
	void nobody_is_followed_elsewhere() {
		server.createContext("/elsewhere", exchange -> {
			asked.incrementAndGet();
			exchange.close();
		});
		server.createContext("/nova", exchange -> {
			exchange.getResponseHeaders().add("Location", "/elsewhere");
			exchange.sendResponseHeaders(302, -1);
			exchange.close();
		});

		assertThat(pictures.read(address)).isEmpty();
		assertThat(asked).hasValue(0);
	}

	@Test
	void whoever_does_not_answer_is_not_waited_for() {
		var goOn = new CountDownLatch(1);
		server.createContext("/nova", exchange -> {
			try {
				goOn.await();
			} catch (InterruptedException _) {
				Thread.currentThread().interrupt();
			}
			exchange.close();
		});

		assertThat(new HttpProviderPictures(_ -> true, Duration.ofMillis(50)).read(address)).isEmpty();
		goOn.countDown();
	}

	@Test
	void an_address_that_is_not_trusted_is_never_asked() throws IOException {
		answer(200, png(new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB)));

		assertThat(new HttpProviderPictures().read(address)).isEmpty();
		assertThat(asked).hasValue(0);
	}

	@ParameterizedTest
	@CsvSource({
			"https://lh3.googleusercontent.com/a/nova, true", "https://avatars.githubusercontent.com/u/1?v=4, true", "https://cdn.discordapp.com/avatars/1/2.png, true",
			"http://lh3.googleusercontent.com/a/nova, false", "https://googleusercontent.com.example.org/a, false", "https://evilgoogleusercontent.com/a, false",
			"https://lh3.googleusercontent.com:8443/a, false", "https://127.0.0.1/a, false", "file:///etc/hosts, false", "nova.png, false"})
	void only_the_providers_themselves_are_trusted(String address, boolean trusted) {
		assertThat(HttpProviderPictures.isOfProvider(URI.create(address))).isEqualTo(trusted);
	}

	private void answer(int status, byte[] content) {
		server.createContext("/nova", exchange -> {
			asked.incrementAndGet();
			send(exchange, status, content);
		});
	}

	private static void send(HttpExchange exchange, int status, byte[] content) throws IOException {
		try (exchange) {
			exchange.sendResponseHeaders(status, content.length == 0 ? -1 : content.length);
			exchange.getResponseBody().write(content);
		}
	}

	private static byte[] png(BufferedImage picture) throws IOException {
		var content = new ByteArrayOutputStream();
		ImageIO.write(picture, "png", content);
		return content.toByteArray();
	}
}
