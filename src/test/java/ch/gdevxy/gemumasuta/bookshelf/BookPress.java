package ch.gdevxy.gemumasuta.bookshelf;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.common.PDStream;
import org.apache.pdfbox.pdmodel.encryption.AccessPermission;
import org.apache.pdfbox.pdmodel.encryption.StandardProtectionPolicy;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName;
import org.apache.pdfbox.pdmodel.interactive.documentnavigation.outline.PDDocumentOutline;
import org.apache.pdfbox.pdmodel.interactive.documentnavigation.outline.PDOutlineItem;
import org.apache.pdfbox.util.Matrix;

/** Prints small books with invented text. */
public final class BookPress {

	private static final PDType1Font PLAIN = new PDType1Font(FontName.HELVETICA);
	private static final PDType1Font BOLD = new PDType1Font(FontName.HELVETICA_BOLD);

	private final PDDocument book = new PDDocument();
	private final PDDocumentOutline outline = new PDDocumentOutline();
	private final List<PDPage> pages = new ArrayList<>();
	private float line;
	private int padding;

	/** A heading, and what stands below it. */
	public BookPress page(String title, String... lines) {
		blank();
		print(BOLD, 20, 60, title);
		line -= 10;
		for (var text : lines) {
			print(PLAIN, 10, 60, text);
		}
		return this;
	}

	public BookPress more(String title, String... lines) {
		line -= 20;
		print(BOLD, 14, 60, title);
		for (var text : lines) {
			print(PLAIN, 10, 60, text);
		}
		return this;
	}

	public BookPress table(String[]... rows) {
		line -= 20;
		for (var row : rows) {
			float at = line;
			for (int cell = 0; cell < row.length; cell++) {
				line = at;
				print(PLAIN, 10, 60 + 130 * cell, row[cell]);
			}
		}
		return this;
	}

	public BookPress blank() {
		var page = new PDPage(PDRectangle.A4);
		book.addPage(page);
		pages.add(page);
		line = 780;
		return this;
	}

	/** On its side in the file, and upright for whoever reads it. */
	public BookPress turned(String text) {
		blank();
		pages.getLast().setRotation(90);
		write(pages.getLast(), content -> {
			content.setFont(PLAIN, 10);
			content.setTextMatrix(Matrix.getRotateInstance(Math.PI / 2, 100, 100));
			content.showText(text);
		});
		return this;
	}

	/** Its content is not what a page may contain. */
	public BookPress broken() {
		return content(new byte[] {'B', 'T', ' ', '/', 'F', '9', ' ', '1', ' ', 'T', 'f', ' ', '(', 'x', ')', ' ', 'T', 'j', ' ', '<', '<', '[', '(', 0, -1, ')'}, 1);
	}

	/** Small in the file, and very large for whoever opens it. */
	public BookPress swelling(int megabytes) {
		return content(new byte[1024 * 1024], megabytes);
	}

	private BookPress content(byte[] part, int times) {
		blank();
		var content = new PDStream(book);
		try (var output = content.createOutputStream(COSName.FLATE_DECODE)) {
			for (int written = 0; written < times; written++) {
				output.write(part);
			}
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		pages.getLast().setContents(content);
		return this;
	}

	public BookPress number(String printed) {
		float at = line;
		line = 30;
		print(PLAIN, 9, 290, printed);
		line = at;
		return this;
	}

	public BookPress bookmark(String title) {
		var item = new PDOutlineItem();
		item.setTitle(title);
		item.setDestination(pages.getLast());
		outline.addLast(item);
		return this;
	}

	/** Makes the file larger than one piece. */
	public BookPress heavy(int megabytes) {
		padding = megabytes;
		return this;
	}

	public byte[] locked(String password) {
		try {
			book.protect(new StandardProtectionPolicy("owner", password, new AccessPermission()));
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		return print();
	}

	public byte[] print() {
		try (book) {
			if (outline.hasChildren()) {
				book.getDocumentCatalog().setDocumentOutline(outline);
			}
			if (padding > 0) {
				var weight = new byte[padding * 1024 * 1024];
				new Random(padding).nextBytes(weight);
				var ballast = new PDStream(book, new ByteArrayInputStream(weight));
				book.getDocumentCatalog().getCOSObject().setItem(COSName.getPDFName("Ballast"), ballast);
			}
			var content = new ByteArrayOutputStream();
			book.save(content);
			return content.toByteArray();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	private void print(PDType1Font font, float size, float left, String text) {
		float at = line;
		write(pages.getLast(), content -> {
			content.setFont(font, size);
			content.newLineAtOffset(left, at);
			content.showText(text);
		});
		line -= size * 1.3f;
	}

	@FunctionalInterface
	private interface Writing {

		void to(PDPageContentStream content) throws IOException;
	}

	private void write(PDPage page, Writing writing) {
		try (var content = new PDPageContentStream(book, page, PDPageContentStream.AppendMode.APPEND, true)) {
			content.beginText();
			writing.to(content);
			content.endText();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
