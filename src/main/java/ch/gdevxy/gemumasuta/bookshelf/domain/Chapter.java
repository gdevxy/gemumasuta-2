package ch.gdevxy.gemumasuta.bookshelf.domain;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Entry;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;

/** @param printed the number on the paper, or null */
public record Chapter(String title, int page, String printed, List<Chapter> chapters) {

	private static final int DEEPEST = 6;

	private record Open(int depth, Chapter chapter) {
	}

	/** Depths may leave out steps, as headings do. */
	public static List<Chapter> tree(List<Entry> entries, Map<Integer, String> printed) {
		var roots = new ArrayList<Chapter>();
		Deque<Open> open = new ArrayDeque<>();
		for (var entry : entries) {
			while (!open.isEmpty() && (open.peek().depth() >= entry.depth() || open.size() >= DEEPEST)) {
				open.pop();
			}
			var chapter = new Chapter(entry.heading(), entry.page(), printed.get(entry.page()), new ArrayList<>());
			(open.isEmpty() ? roots : open.peek().chapter().chapters()).add(chapter);
			open.push(new Open(entry.depth(), chapter));
		}
		return roots;
	}
}
