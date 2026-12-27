package ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookReader.Inspection;
import ch.gdevxy.gemumasuta.bookshelf.domain.Bookmark;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.BookStyle.Sample;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Composer;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeSet;
import javax.imageio.ImageIO;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.COSDictionary;
import org.apache.pdfbox.io.MemoryUsageSetting;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.apache.pdfbox.pdmodel.interactive.documentnavigation.outline.PDOutlineItem;
import org.apache.pdfbox.pdmodel.interactive.documentnavigation.outline.PDOutlineNode;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;

final class OpenPdf implements AutoCloseable {

	private static final long MOST_ON_DISK = 256L * 1024 * 1024;
	private static final int COVER_WIDTH = 600;
	private static final int COVER_HEIGHT = 900;
	private static final int MOST_BOOKMARKS = 3000;
	private static final int DEEPEST_BOOKMARK = 5;
	private static final int LONGEST_TITLE = 160;
	private static final int SAMPLED_PLACES = 12;
	private static final int PAGES_AT_A_PLACE = 3;

	private final PDDocument document;
	private final String[] labels;

	private OpenPdf(PDDocument document) {
		this.document = document;
		this.labels = labels(document);
	}

	static OpenPdf open(Path file) throws IOException {
		return new OpenPdf(Loader.loadPDF(file.toFile(), MemoryUsageSetting.setupTempFileOnly(MOST_ON_DISK).streamCache));
	}

	static Inspection inspect(Path file) {
		try (var pdf = open(file)) {
			return new Inspection(pdf.pages(), false, pdf.bookmarks());
		} catch (InvalidPasswordException _) {
			return new Inspection(0, true, List.of());
		} catch (IOException | RuntimeException e) {
			System.err.println("Cannot be opened: " + e);
			return Inspection.UNREADABLE;
		}
	}

	static Optional<byte[]> cover(Path file) throws IOException {
		try (var pdf = open(file)) {
			var renderer = new PDFRenderer(pdf.document);
			renderer.setSubsamplingAllowed(true);
			var box = pdf.document.getPage(0).getCropBox();
			boolean sideways = pdf.document.getPage(0).getRotation() % 180 != 0;
			float width = sideways ? box.getHeight() : box.getWidth();
			float height = sideways ? box.getWidth() : box.getHeight();
			var picture = renderer.renderImage(0, Math.min(COVER_WIDTH / width, COVER_HEIGHT / height), ImageType.RGB);
			return isBlank(picture) ? Optional.empty() : Optional.of(jpeg(picture));
		}
	}

	/** Some kinds of pictures cannot be painted here, and a white page is no cover. */
	private static boolean isBlank(BufferedImage picture) {
		var colours = picture.getRGB(0, 0, picture.getWidth(), picture.getHeight(), null, 0, picture.getWidth());
		for (int colour : colours) {
			if (colour != colours[0]) {
				return false;
			}
		}
		return true;
	}

	private static byte[] jpeg(BufferedImage picture) throws IOException {
		var content = new ByteArrayOutputStream();
		ImageIO.write(picture, "jpeg", content);
		return content.toByteArray();
	}

	int pages() {
		return document.getNumberOfPages();
	}

	/** Neighbouring pages from everywhere in the book. */
	List<Sample> samples() {
		var numbers = new TreeSet<Integer>();
		for (int place = 0; place < SAMPLED_PLACES; place++) {
			for (int next = 0; next < PAGES_AT_A_PLACE; next++) {
				numbers.add(Math.min(pages(), 1 + place * pages() / SAMPLED_PLACES + next));
			}
		}
		var samples = new ArrayList<Sample>();
		for (int number : numbers) {
			try {
				samples.add(glyphs(number));
			} catch (IOException | RuntimeException | StackOverflowError e) {
				System.err.println("Page " + number + " is no sample: " + e);
			}
		}
		return samples;
	}

	PageText read(int number, Composer composer) throws IOException {
		return composer.read(glyphs(number), GlyphCollector.width(document.getPage(number - 1)), labels == null ? null : labels[number - 1], this::nearby);
	}

	private Optional<Sample> nearby(int number) {
		if (number < 1 || number > pages()) {
			return Optional.empty();
		}
		try {
			return Optional.of(glyphs(number));
		} catch (IOException | RuntimeException | StackOverflowError _) {
			return Optional.empty();
		}
	}

	private Sample glyphs(int number) throws IOException {
		var page = document.getPage(number - 1);
		return new Sample(number, GlyphCollector.height(page), GlyphCollector.glyphs(page));
	}

	/** @return null when the file only counts its pages from 1, which says nothing about the paper */
	private static String[] labels(PDDocument document) {
		try {
			var labels = document.getDocumentCatalog().getPageLabels();
			if (labels == null) {
				return null;
			}
			var all = labels.getLabelsByPageIndices();
			boolean telling = false;
			for (int page = 0; page < all.length; page++) {
				telling |= !String.valueOf(page + 1).equals(all[page]);
				all[page] = all[page] == null || all[page].isBlank() ? null : tidy(all[page], 12);
			}
			return telling && all.length == document.getNumberOfPages() ? all : null;
		} catch (IOException | RuntimeException _) {
			return null;
		}
	}

	private List<Bookmark> bookmarks() {
		var bookmarks = new ArrayList<Bookmark>();
		try {
			var outline = document.getDocumentCatalog().getDocumentOutline();
			if (outline != null) {
				Map<COSDictionary, Integer> numbers = new IdentityHashMap<>();
				int number = 0;
				for (var page : document.getPages()) {
					numbers.put(page.getCOSObject(), ++number);
				}
				collect(outline, 0, numbers, bookmarks);
			}
		} catch (RuntimeException e) {
			System.err.println("Bookmarks end early: " + e);
		}
		return bookmarks;
	}

	private void collect(PDOutlineNode parent, int depth, Map<COSDictionary, Integer> numbers, List<Bookmark> bookmarks) {
		for (var item : parent.children()) {
			if (bookmarks.size() >= MOST_BOOKMARKS) {
				return;
			}
			var page = page(item);
			var title = item.getTitle() == null ? "" : tidy(item.getTitle(), LONGEST_TITLE);
			if (page != null && numbers.containsKey(page.getCOSObject()) && !title.isEmpty()) {
				bookmarks.add(new Bookmark(title, numbers.get(page.getCOSObject()), depth));
			}
			if (depth < DEEPEST_BOOKMARK) {
				collect(item, depth + 1, numbers, bookmarks);
			}
		}
	}

	private PDPage page(PDOutlineItem item) {
		try {
			return item.findDestinationPage(document);
		} catch (IOException | RuntimeException _) {
			return null;
		}
	}

	private static String tidy(String text, int longest) {
		var tidy = text.replaceAll("[\\p{Cc}\\p{Co}\\s]+", " ").strip();
		return (tidy.length() > longest ? tidy.substring(0, longest) : tidy).replaceAll("\\p{Cs}+", "");
	}

	@Override
	public void close() throws IOException {
		document.close();
	}
}
