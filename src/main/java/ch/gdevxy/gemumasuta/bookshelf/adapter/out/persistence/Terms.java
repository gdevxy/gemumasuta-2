package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.domain.Question;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * A question in the language of some books, as PostgreSQL understands it.
 *
 * @param each what fits each word that counts
 * @param whole what fits all of them, when the last one was typed to its end
 * @param name the words from the first that counts to the last, without accents
 * @param cell a pattern for a short cell of a table that begins with one of them and has them all. A longer one is a sentence and no name
 */
record Terms(List<String> each, String whole, String name, String cell) {

	private static final int LETTERS_BEFORE_GUESSING = 3;
	private static final int MOST_ENDINGS = 40;
	private static final int LONGEST_NAME = 40;
	private static final Pattern LEXEME = Pattern.compile("'([^']+)'");

	private record Word(String plain, String asked, String whole) {

		boolean isSmall() {
			return asked.isEmpty();
		}

		/** What all forms of the word begin with, as a pattern. */
		String beginning() {
			int same = LEXEME.matcher(whole).results().map(MatchResult::group).map(lexeme -> lexeme.substring(1, lexeme.length() - 1)).findFirst().map(this::shared).orElse(0);
			return (same < 2 ? plain : plain.substring(0, same)).replaceAll("([^\\p{L}\\p{N}])", "\\\\$1");
		}

		private int shared(String lexeme) {
			int same = 0;
			while (same < Math.min(lexeme.length(), plain.length()) && lexeme.charAt(same) == plain.charAt(same)) {
				same++;
			}
			return same;
		}
	}

	/** Small words count only when there are no others, because "Will" can be the name of a rule. */
	static Terms of(Question question, String configuration, UUID[] files, JdbcClient jdbc) {
		var words = jdbc.sql("""
				SELECT lower(unaccent(word)) AS plain, plainto_tsquery((:configuration || '_asked')::regconfig, word)::text AS asked,
				  plainto_tsquery(:configuration::regconfig, word)::text AS whole
				FROM unnest(:words::text[]) WITH ORDINALITY AS asked (word, position) ORDER BY position""")
				.param("configuration", configuration).param("words", question.words().toArray(String[]::new))
				.query((row, _) -> new Word(row.getString("plain"), row.getString("asked"), row.getString("whole"))).list();
		boolean onlySmall = words.stream().allMatch(Word::isSmall);
		var each = new ArrayList<String>();
		var whole = new ArrayList<String>();
		var counting = new ArrayList<Integer>();
		for (int at = 0; at < words.size(); at++) {
			var word = words.get(at);
			if (word.whole().isEmpty() || word.isSmall() && !onlySmall) {
				continue;
			}
			counting.add(at);
			whole.add("(" + word.whole() + ")");
			var fitting = question.open() && at == words.size() - 1 ? beginnings(word, configuration, files, jdbc) : List.of(word.whole());
			each.add("(" + String.join(" | ", fitting) + ")");
		}
		if (counting.isEmpty()) {
			return new Terms(each, "", "", "");
		}
		var name = words.subList(counting.getFirst(), counting.getLast() + 1).stream().map(Word::plain).collect(Collectors.joining(" "));
		return new Terms(each, String.join(" & ", whole), name, cell(counting.stream().map(at -> words.get(at).beginning()).toList()));
	}

	private static String cell(List<String> beginnings) {
		return "(?=%s)%s[^|\\n]{1,%d}( \\||$)".formatted(String.join("|", beginnings),
				beginnings.stream().map(beginning -> "(?=[^|\\n]*\\m" + beginning + ")").collect(Collectors.joining()), LONGEST_NAME);
	}

	/** What begins with the word is found by its beginning alone. Every other form costs time for each passage. */
	private static List<String> beginnings(Word word, String configuration, UUID[] files, JdbcClient jdbc) {
		var others = Stream.concat(Stream.of(word.whole()), endings(word.plain(), configuration, files, jdbc).stream())
				.filter(form -> !form.startsWith("'" + word.plain().replace("'", "''"))).distinct();
		return Stream.concat(Stream.of(beginning(word.plain())), others).toList();
	}

	private static String beginning(String word) {
		return "'" + word.replace("\\", "\\\\").replace("'", "''") + "':*";
	}

	/** Words are stored without their endings, so "grappli" is not the beginning of what is stored for "grappling". */
	private static List<String> endings(String word, String configuration, UUID[] files, JdbcClient jdbc) {
		if (word.length() < LETTERS_BEFORE_GUESSING) {
			return List.of();
		}
		return jdbc.sql("""
				SELECT DISTINCT plainto_tsquery(:configuration::regconfig, word)::text FROM (
				  SELECT word FROM bookshelf.word WHERE file_id = ANY(:files) AND starts_with(word, :word) AND word >= :word LIMIT :most) AS fitting""")
				.param("configuration", configuration).param("files", files).param("word", word).param("most", MOST_ENDINGS)
				.query(String.class).list().stream().filter(ending -> !ending.isEmpty()).toList();
	}

	boolean isEmpty() {
		return each.isEmpty();
	}

	/** How many of the terms a column has. Written out, because it is worked out for thousands of passages. */
	String counted(String column) {
		return IntStream.range(0, each.size()).mapToObj(at -> "(%s @@ :term%d::tsquery)::int".formatted(column, at)).collect(Collectors.joining(" + "));
	}

	Map<String, String> named() {
		return IntStream.range(0, each.size()).boxed().collect(Collectors.toMap(at -> "term" + at, each::get));
	}

	String all() {
		return String.join(" & ", each);
	}

	String any() {
		return each.stream().collect(Collectors.joining(" | "));
	}
}
