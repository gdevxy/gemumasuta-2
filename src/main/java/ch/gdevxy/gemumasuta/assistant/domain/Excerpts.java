package ch.gdevxy.gemumasuta.assistant.domain;

import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.bookshelf.PassageView;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** The passages of books that travel with one question, under handles such as b1. The writer can point to these and to nothing else. */
public final class Excerpts {

	public static final int MOST_WORDS = 6_000;
	public static final Excerpts NONE = new Excerpts(List.of());
	private static final int FEWEST_WORDS = 30;

	private final List<Excerpt> all;

	private Excerpts(List<Excerpt> all) {
		this.all = List.copyOf(all);
	}

	/** @param text as much of the passage as the writer gets to see */
	public record Excerpt(String handle, PageRef at, String heading, List<String> path, String text) {

		public Set<String> figures() {
			return Figures.supportedBy(heading + "\n" + String.join("\n", path) + "\n" + text);
		}

		/** Whether these very words stand here, whatever their case and punctuation. */
		public boolean says(String words) {
			var wanted = plain(words);
			return wanted.chars().filter(Character::isLetterOrDigit).count() > 2 && plain(heading + " " + text).contains(wanted);
		}

		private static String plain(String text) {
			return " " + text.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").strip() + " ";
		}
	}

	/** As many as fit, the most important first. One that is too long is cut at its end. */
	public static Excerpts of(List<PassageView> passages, int mostWords) {
		var chosen = new ArrayList<Excerpt>();
		var seen = new HashSet<UUID>();
		int left = Math.min(mostWords, MOST_WORDS);
		for (var passage : passages) {
			if (left < FEWEST_WORDS || !seen.add(passage.id()) || passage.text().isBlank()) {
				continue;
			}
			var text = beginning(passage.text(), left);
			left -= words(text);
			chosen.add(new Excerpt("b" + (chosen.size() + 1), passage.at(), passage.heading(), passage.path(), text));
		}
		return new Excerpts(chosen);
	}

	private static int words(String text) {
		return text.strip().split("\\s+").length;
	}

	private static String beginning(String text, int words) {
		int at = 0;
		for (int count = 0; at < text.length(); count++) {
			while (at < text.length() && Character.isWhitespace(text.charAt(at))) {
				at++;
			}
			if (count == words) {
				return text.substring(0, at).strip();
			}
			while (at < text.length() && !Character.isWhitespace(text.charAt(at))) {
				at++;
			}
		}
		return text;
	}

	public List<Excerpt> all() {
		return all;
	}

	public boolean isEmpty() {
		return all.isEmpty();
	}

	/** Handles that were never given are left out. */
	public List<Excerpt> at(List<String> handles) {
		var wanted = handles == null ? Set.of() : handles.stream().map(Handles::normal).collect(Collectors.toSet());
		return all.stream().filter(excerpt -> wanted.contains(excerpt.handle())).toList();
	}

	/** The passage that has these words, if possible the one that was named. */
	public Optional<Excerpt> saying(String words, String handle) {
		return at(List.of(handle)).stream().filter(excerpt -> excerpt.says(words)).findFirst()
				.or(() -> all.stream().filter(excerpt -> excerpt.says(words)).findFirst());
	}
}
