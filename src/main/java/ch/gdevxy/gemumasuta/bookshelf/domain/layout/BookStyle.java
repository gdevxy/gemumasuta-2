package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import ch.gdevxy.gemumasuta.shared.Language;
import ch.gdevxy.gemumasuta.shared.LanguageGuess;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.function.IntFunction;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * What the pages of a book have in common, learned from a few of them.
 *
 * @param bodySize the size of the usual text
 * @param furniture the places at the edges where lines repeat: chapter names, page numbers
 */
public record BookStyle(float bodySize, List<Furniture> furniture) {

	private static final float EDGE = 0.13f;
	private static final float SAME_HEIGHT = 2.5f;
	private static final int REPEATED = 3;
	private static final float CLEARLY_BIGGER = 1.3f;
	private static final int[] NEAR = {-1, 1, -2, 2};
	private static final Pattern NUMBER = Pattern.compile("(?<![\\d.,])\\d{1,4}(?![\\d.,]*\\d)");
	private static final Pattern ROMAN = Pattern.compile("[ivxlc]{1,8}", Pattern.CASE_INSENSITIVE);

	/**
	 * A place where lines repeat. Something else can stand there too, such as the title of a section that begins at the top of a page.
	 *
	 * @param offsets by how much the printed number differs from the place in the file. Usually one, and none when it has no number
	 * @param repeated the lines seen there more than once, with # for every number
	 * @param titles large lines that stand there on most pages
	 */
	public record Furniture(float baseline, Set<Integer> offsets, Set<String> repeated, Set<String> titles) {
	}

	/** @param number of the page in the file, from 1 */
	public record Sample(int number, float height, List<Glyph> glyphs) {
	}

	/** Words of one line at the edge. What is clearly bigger than the usual text is a line of its own. */
	private record Edge(int page, float baseline, boolean big, List<Word> words) {

		String text() {
			return words.stream().map(Word::text).collect(Collectors.joining(" "));
		}

		String pattern() {
			return text().replaceAll("\\d+", "#");
		}
	}

	/** Nothing when there is too little text, or none in a language known here. */
	public static Optional<Language> language(List<Sample> samples) {
		return LanguageGuess.of(samples.stream().flatMap(sample -> Word.of(sample.glyphs()).stream()).map(Word::text).toList());
	}

	static float rounded(float size) {
		return Math.round(size * 2) / 2f;
	}

	public static BookStyle of(List<Sample> samples) {
		float bodySize = bodySize(samples);
		return new BookStyle(bodySize, furniture(samples, bodySize));
	}

	private static float bodySize(List<Sample> samples) {
		Map<Float, Integer> letters = new HashMap<>();
		samples.forEach(sample -> sample.glyphs().forEach(glyph -> letters.merge(rounded(glyph.size()), 1, Integer::sum)));
		return letters.entrySet().stream().max(Map.Entry.comparingByValue()).map(Map.Entry::getKey).orElse(10f);
	}

	private static List<Furniture> furniture(List<Sample> samples, float bodySize) {
		var heights = new ArrayList<List<Edge>>();
		samples.stream().flatMap(sample -> edges(sample, bodySize).stream())
				.sorted((one, other) -> Float.compare(one.baseline(), other.baseline()))
				.forEach(edge -> {
					if (heights.isEmpty() || edge.baseline() - heights.getLast().getFirst().baseline() > SAME_HEIGHT) {
						heights.add(new ArrayList<>());
					}
					heights.getLast().add(edge);
				});
		return heights.stream().flatMap(edges -> furniture(edges, samples).stream()).toList();
	}

	private static Optional<Furniture> furniture(List<Edge> edges, List<Sample> samples) {
		var offsets = offsets(edges);
		var repeated = repeated(edges.stream().filter(edge -> !edge.big()).toList());
		var titles = titles(edges.stream().filter(Edge::big).toList(), samples);
		return offsets.isEmpty() && repeated.isEmpty() && titles.isEmpty() ? Optional.empty()
				: Optional.of(new Furniture(edges.getFirst().baseline(), offsets, repeated, titles));
	}

	private static Set<Integer> offsets(List<Edge> edges) {
		Map<Integer, Set<Integer>> pages = new HashMap<>();
		edges.forEach(edge -> numbers(edge.text()).forEach(number -> pages.computeIfAbsent(number - edge.page(), _ -> new HashSet<>()).add(edge.page())));
		long all = edges.stream().map(Edge::page).distinct().count();
		return pages.entrySet().stream().filter(seen -> seen.getValue().size() >= REPEATED && 5 * seen.getValue().size() >= all)
				.map(Map.Entry::getKey).collect(Collectors.toSet());
	}

	private static Set<String> repeated(List<Edge> edges) {
		var again = pages(edges, Edge::pattern).entrySet().stream().filter(seen -> seen.getValue().size() > 1).toList();
		int alike = again.stream().mapToInt(seen -> seen.getValue().size()).sum();
		return alike >= REPEATED && 2 * alike >= edges.size() ? again.stream().map(Map.Entry::getKey).collect(Collectors.toSet()) : Set.of();
	}

	/** Left and right pages often have different ones, so each side counts for itself. */
	private static Set<String> titles(List<Edge> edges, List<Sample> samples) {
		return pages(edges, Edge::text).entrySet().stream().filter(seen -> IntStream.of(0, 1).anyMatch(side -> {
			long there = seen.getValue().stream().filter(page -> page % 2 == side).count();
			return there >= REPEATED && 2 * there > samples.stream().filter(sample -> sample.number() % 2 == side).count();
		})).map(Map.Entry::getKey).collect(Collectors.toSet());
	}

	private static Map<String, Set<Integer>> pages(List<Edge> edges, Function<Edge, String> text) {
		return edges.stream().collect(Collectors.groupingBy(text, Collectors.mapping(Edge::page, Collectors.toSet())));
	}

	private static Stream<Integer> numbers(String text) {
		return NUMBER.matcher(text).results().map(number -> Integer.parseInt(number.group()));
	}

	private static List<Edge> edges(Sample sample, float bodySize) {
		return edges(sample.number(), sample.height(), Word.of(sample.glyphs()), bodySize);
	}

	private static List<Edge> edges(int page, float height, List<Word> words, float bodySize) {
		return Segment.rows(words.stream().filter(word -> isAtTheEdge(word.baseline(), height)).toList()).stream()
				.flatMap(row -> row.stream().collect(Collectors.partitioningBy(word -> word.size() > CLEARLY_BIGGER * bodySize)).entrySet().stream()
						.filter(part -> !part.getValue().isEmpty())
						.map(part -> new Edge(page, row.getFirst().baseline(), part.getKey(), part.getValue()))).toList();
	}

	private static boolean isAtTheEdge(float baseline, float height) {
		return baseline < EDGE * height || baseline > (1 - EDGE) * height;
	}

	/**
	 * The words that are only there because every page has them.
	 *
	 * @param others gives a page nearby, for a line that was in no sample. Asked only when it matters
	 */
	Set<Word> furniture(Sample page, List<Word> words, IntFunction<Optional<Sample>> others) {
		return edges(page.number(), page.height(), words, bodySize).stream()
				.filter(edge -> furniture.stream().filter(line -> stands(edge.words().getFirst(), line)).anyMatch(line -> isFurniture(edge, line, others)))
				.flatMap(edge -> edge.words().stream()).collect(Collectors.toSet());
	}

	private boolean isFurniture(Edge edge, Furniture line, IntFunction<Optional<Sample>> others) {
		boolean counts = numbers(edge.text()).anyMatch(number -> line.offsets().contains(number - edge.page()));
		if (edge.big()) {
			return line.titles().contains(edge.text()) || counts && edge.words().size() == 1 && NUMBER.matcher(edge.text()).matches();
		}
		return counts || line.repeated().contains(edge.pattern()) || IntStream.of(NEAR).mapToObj(near -> others.apply(edge.page() + near)).flatMap(Optional::stream)
				.flatMap(other -> edges(other, bodySize).stream())
				.anyMatch(other -> !other.big() && stands(other.words().getFirst(), line) && other.pattern().equals(edge.pattern()));
	}

	private static boolean stands(Word word, Furniture line) {
		return word.baseline() > line.baseline() - 1 && word.baseline() < line.baseline() + SAME_HEIGHT + 1;
	}

	/** @return the number on the paper, when one is printed where this book prints them */
	Optional<String> printedNumber(int page, List<Word> words) {
		for (var line : furniture) {
			if (line.offsets().isEmpty()) {
				continue;
			}
			var there = words.stream().filter(word -> stands(word, line)).map(Word::text).toList();
			var known = there.stream().flatMap(text -> NUMBER.matcher(text).results()).map(number -> number.group())
					.filter(number -> line.offsets().contains(Integer.parseInt(number) - page)).findFirst();
			if (known.isPresent()) {
				return known;
			}
			var roman = there.stream().filter(text -> ROMAN.matcher(text).matches()).findFirst();
			if (roman.isPresent()) {
				return roman;
			}
		}
		return Optional.empty();
	}
}
