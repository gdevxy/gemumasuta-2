package ch.gdevxy.gemumasuta.bookshelf.adapter.out.pdf;

import ch.gdevxy.gemumasuta.bookshelf.domain.layout.Glyph;
import java.io.IOException;
import java.text.Normalizer;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import org.apache.pdfbox.contentstream.operator.Operator;
import org.apache.pdfbox.cos.COSBase;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;

/** Takes the letters of one page. Text that runs sideways is left out, because it only decorates. */
final class GlyphCollector extends PDFTextStripper {

	private static final Duration LONGEST = Duration.ofSeconds(10);
	private static final int MOST_GLYPHS = 60_000;
	private static final int HEAVY = 600;
	private static final Pattern BOLD = Pattern.compile("bold|black|heavy|demi|semibd", Pattern.CASE_INSENSITIVE);
	private static final Pattern LIGATURES = Pattern.compile("[\uFB00-\uFB06]");
	private static final Pattern UNPRINTABLE = Pattern.compile("[\\p{Cc}\\p{Co}\\p{Cn}\\p{Cs}\uFEFF\u200B-\u200F\uFFFD]");

	private final List<Glyph> glyphs = new ArrayList<>();
	private final Set<String> places = new HashSet<>();
	private final PDPage page;
	private final long deadline = System.nanoTime() + LONGEST.toNanos();

	private GlyphCollector(PDPage page) {
		this.page = page;
		setStartPage(0);
	}

	static List<Glyph> glyphs(PDPage page) throws IOException {
		var collector = new GlyphCollector(page);
		try {
			if (page.hasContents()) {
				collector.processPage(page);
			}
		} catch (EnoughException _) {
			page.removePageResourceFromCache();
		}
		return collector.glyphs;
	}

	static float width(PDPage page) {
		return isSideways(page) ? page.getCropBox().getHeight() : page.getCropBox().getWidth();
	}

	static float height(PDPage page) {
		return isSideways(page) ? page.getCropBox().getWidth() : page.getCropBox().getHeight();
	}

	private static boolean isSideways(PDPage page) {
		return page.getRotation() % 180 != 0;
	}

	@Override
	protected void processOperator(Operator operator, List<COSBase> operands) throws IOException {
		if (glyphs.size() > MOST_GLYPHS || System.nanoTime() > deadline) {
			throw new EnoughException();
		}
		super.processOperator(operator, operands);
	}

	@Override
	protected void processTextPosition(TextPosition position) {
		var text = readable(position.getUnicode());
		float size = position.getTextMatrix().getScalingFactorY();
		if (text.isEmpty() || size <= 0 || position.getDir() != page.getRotation() || isOutside(position) || !text.isBlank() && isPrintedTwice(position, text)) {
			return;
		}
		glyphs.add(new Glyph(text, position.getX(), position.getY(), position.getWidth(), size, isBold(position.getFont())));
	}

	private boolean isOutside(TextPosition position) {
		return position.getX() < 0 || position.getX() > width(page) || position.getY() < 0 || position.getY() > height(page);
	}

	/** Some files print letters twice, a hair apart, to make them bold. */
	private boolean isPrintedTwice(TextPosition position, String text) {
		int x = Math.round(position.getX());
		int y = Math.round(position.getY());
		for (int left = x - 1; left <= x + 1; left++) {
			for (int top = y - 1; top <= y + 1; top++) {
				if (places.contains(text + left + "/" + top)) {
					return true;
				}
			}
		}
		places.add(text + x + "/" + y);
		return false;
	}

	private static String readable(String text) {
		if (text == null) {
			return "";
		}
		if (text.length() == 1 && Character.isLetterOrDigit(text.charAt(0)) && text.charAt(0) < 128) {
			return text;
		}
		var known = LIGATURES.matcher(text).replaceAll(ligature -> Normalizer.normalize(ligature.group(), Normalizer.Form.NFKC));
		return UNPRINTABLE.matcher(known.replaceAll("\\s", " ")).replaceAll("");
	}

	private static boolean isBold(PDFont font) {
		var name = font.getName();
		var descriptor = font.getFontDescriptor();
		return name != null && BOLD.matcher(name.toLowerCase(Locale.ROOT)).find()
				|| descriptor != null && (descriptor.isForceBold() || descriptor.getFontWeight() >= HEAVY);
	}

	@Override
	protected void writePage() {
		// The letters are all that is wanted.
	}

	@Override
	protected void startPage(PDPage page) {
		// There is nothing to write to.
	}

	@Override
	protected void endPage(PDPage page) {
		// There is nothing to write to.
	}

	private static final class EnoughException extends IOException {
	}
}
