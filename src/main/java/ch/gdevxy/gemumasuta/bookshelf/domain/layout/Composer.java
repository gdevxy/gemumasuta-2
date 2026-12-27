package ch.gdevxy.gemumasuta.bookshelf.domain.layout;

import ch.gdevxy.gemumasuta.bookshelf.PassageKind;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.BookStyle.Sample;
import ch.gdevxy.gemumasuta.bookshelf.domain.layout.PageText.PlacedWord;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.function.IntFunction;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/** Makes text of the pages of one book, one after the other, and remembers which headings the next page is below. */
public final class Composer {

	private static final int LONGEST_PASSAGE = 1600;
	private static final int MOST_WORDS = 6000;
	private static final int MOST_PASSAGES = 300;
	private static final int FEWEST_ENTRIES = 10;
	private static final Pattern ENTRY = Pattern.compile("[^|]*\\p{L}[^|]*[\\s.,\u2026]\\d{1,4}(?:[\\s,\u2013-]+\\d{1,4})*");

	private final BookStyle style;
	private final CreatureHint creatures;
	private final Hyphens hyphens = new Hyphens();
	private List<Heading> path;

	public Composer(BookStyle style, List<CreatureSigns> creatures, List<Heading> path) {
		this.style = style;
		this.creatures = new CreatureHint(creatures);
		this.path = path;
	}

	/**
	 * @param printed the number the file itself gives the page, or null
	 * @param others gives a page nearby, when there is one that can be read
	 */
	public PageText read(Sample page, float width, String printed, IntFunction<Optional<Sample>> others) {
		var all = Word.of(page.glyphs());
		var furniture = style.furniture(page, all, others);
		var words = all.stream().filter(word -> !furniture.contains(word)).toList();
		hyphens.learn(words);
		var blocks = new Blocks(style.bodySize(), hyphens);
		var before = path;
		var sections = sections(blocks.of(Columns.of(words)));
		boolean listing = isListing(words);
		var passages = new ArrayList<PagePassage>();
		int rest = restOfCreature(sections, before);
		if (rest > 0) {
			passages.add(creature(sections.subList(0, rest), creatureOf(before).orElseThrow(), page, width));
		}
		path = path.stream().map(heading -> before.contains(heading) ? heading.ofAnything() : heading).toList();
		for (int at = rest; at < sections.size() && passages.size() < MOST_PASSAGES; at++) {
			int creature = creature(sections, at);
			if (creature > at) {
				var whole = sections.subList(at, creature);
				passages.add(creature(whole, whole.getFirst(), page, width));
				at = creature - 1;
			} else {
				passages.addAll(passages(sections.get(at), listing, page, width));
			}
		}
		var placed = words.stream().limit(MOST_WORDS)
				.map(word -> new PlacedWord(blocks.joined().getOrDefault(word, word.text()), Spot.of(word.box(), width, page.height()))).toList();
		return new PageText(page.number(), printed == null ? style.printedNumber(page.number(), all).orElse(null) : printed, passages, placed, path);
	}

	private record Section(List<Heading> path, Box title, List<Block> blocks) {

		boolean starts() {
			return title != null;
		}

		String text() {
			return Composer.text(blocks.stream());
		}

		boolean isInside(Section other) {
			return !starts() || path.size() > other.path.size() && path.subList(0, other.path.size()).equals(other.path);
		}
	}

	private List<Section> sections(List<Block> blocks) {
		var sections = new ArrayList<Section>();
		sections.add(new Section(path, null, new ArrayList<>()));
		var beforeCaption = path;
		boolean captionOnly = false;
		for (int at = 0; at < blocks.size(); at++) {
			var block = blocks.get(at);
			if (block instanceof Block.Title title) {
				beforeCaption = path;
				captionOnly = !title.enlarged();
				path = isCreature(blocks, at) ? within(path, title.heading().ofCreature()) : below(path, title.heading());
				sections.add(new Section(path, title.box(), new ArrayList<>()));
			} else if (captionOnly && block instanceof Block.Grid && sections.getLast().blocks().isEmpty()) {
				sections.getLast().blocks().add(block);
				path = beforeCaption;
				sections.add(new Section(path, null, new ArrayList<>()));
			} else {
				sections.getLast().blocks().add(block);
			}
		}
		sections.removeIf(section -> !section.starts() && section.blocks().isEmpty());
		return sections;
	}

	private static List<Heading> below(List<Heading> path, Heading next) {
		return with(path.stream().takeWhile(heading -> heading.rank() > next.rank()).toList(), next);
	}

	/** The box of a creature often has a larger title than the text it belongs to. Then it is inside that text, and the next title there ends it. */
	private static List<Heading> within(List<Heading> path, Heading next) {
		int above = below(path, next).size() - 1;
		if (above == path.size() || path.get(above).rank() == next.rank()) {
			return below(path, next);
		}
		int beside = above;
		while (beside < path.size() && path.get(beside).rank() < next.rank()) {
			beside++;
		}
		return with(path.subList(0, beside), next);
	}

	private static List<Heading> with(List<Heading> above, Heading next) {
		var result = new ArrayList<>(above);
		result.add(next);
		return List.copyOf(result);
	}

	private boolean isCreature(List<Block> blocks, int title) {
		int rank = ((Block.Title) blocks.get(title)).heading().rank();
		var following = blocks.subList(title + 1, blocks.size());
		var first = following.stream().takeWhile(block -> !(block instanceof Block.Title));
		var whole = following.stream().takeWhile(block -> !(block instanceof Block.Title other) || other.heading().rank() < rank);
		return creatures.matches(text(first), text(whole));
	}

	private static String text(Stream<Block> blocks) {
		return blocks.map(Block::text).collect(Collectors.joining("\n"));
	}

	/** @return where the creature ends that starts at this section, or {@code start} when it is none */
	private int creature(List<Section> sections, int start) {
		var first = sections.get(start);
		if (!first.starts()) {
			return start;
		}
		int end = start + 1;
		while (end < sections.size() && sections.get(end).isInside(first)) {
			end++;
		}
		var whole = sections.subList(start, end).stream().map(section -> section.path().getLast().text() + "\n" + section.text()).collect(Collectors.joining("\n"));
		return creatures.matches(first.text(), whole) ? end : start;
	}

	/** The creature that the page before ended with, as if all of this page were about it. */
	private static Optional<Section> creatureOf(List<Heading> path) {
		return IntStream.range(0, path.size()).filter(at -> path.get(at).creature()).boxed().reduce((_, last) -> last)
				.map(at -> new Section(path.subList(0, at + 1), null, List.of()));
	}

	/** @return where the description ends that began on the page before, or 0 when there is none */
	private static int restOfCreature(List<Section> sections, List<Heading> before) {
		return creatureOf(before).map(creature -> {
			int end = 0;
			while (end < sections.size() && isPartOf(sections.get(end), creature)) {
				end++;
			}
			return end;
		}).orElse(0);
	}

	private static boolean isPartOf(Section section, Section creature) {
		int depth = creature.path().size();
		return section.path().size() >= depth && section.path().subList(0, depth).equals(creature.path()) && (section.path().size() > depth || !section.starts());
	}

	/** @param named has the heading of the whole */
	private static PagePassage creature(List<Section> sections, Section named, Sample page, float width) {
		var text = new StringBuilder();
		var boxes = new ArrayList<Box>();
		for (var section : sections) {
			if (section.starts()) {
				boxes.add(section.title());
				if (section != named) {
					text.append(section.path().getLast().text()).append('\n');
				}
			}
			text.append(section.text()).append('\n');
			section.blocks().forEach(block -> boxes.add(block.box()));
		}
		return passage(PassageKind.CREATURE, named, named.starts(), false, text.toString().strip(), List.of(), Box.around(boxes), page, width);
	}

	private static List<PagePassage> passages(Section section, boolean listing, Sample page, float width) {
		var passages = new ArrayList<PagePassage>();
		var text = new StringBuilder();
		var box = section.title();
		boolean starts = section.starts();
		for (var block : section.blocks()) {
			boolean grid = block instanceof Block.Grid;
			if (!text.isEmpty() && (grid || text.length() + block.text().length() > LONGEST_PASSAGE)) {
				passages.add(passage(PassageKind.TEXT, section, starts, listing, text.toString(), List.of(), box, page, width));
				starts = false;
				text.setLength(0);
				box = null;
			}
			box = box == null ? block.box() : box.and(block.box());
			if (block instanceof Block.Grid(var rows, _)) {
				passages.add(passage(listing ? PassageKind.TEXT : PassageKind.TABLE, section, starts, listing, block.text(), listing ? List.of() : rows, box, page, width));
				starts = false;
				box = null;
			} else {
				text.append(text.isEmpty() ? "" : "\n").append(block.text());
			}
		}
		if (!text.isEmpty() || passages.isEmpty()) {
			passages.add(passage(PassageKind.TEXT, section, starts, listing, text.toString(), List.of(), box, page, width));
		}
		return passages;
	}

	private static PagePassage passage(PassageKind kind, Section section, boolean starts, boolean listing, String text, List<List<String>> rows, Box box, Sample page,
			float width) {
		var headings = section.path().stream().map(Heading::text).toList();
		return new PagePassage(kind, headings.isEmpty() ? "" : headings.getLast(), headings.isEmpty() ? List.of() : headings.subList(0, headings.size() - 1),
				starts, listing, text, rows, Spot.of(box, width, page.height()));
	}

	private static boolean isListing(List<Word> words) {
		var lines = Columns.of(words).stream().flatMap(part -> part.stream()).map(Segment::text).filter(text -> text.length() > 3).toList();
		long entries = lines.stream().filter(line -> ENTRY.matcher(line).matches()).count();
		return entries >= FEWEST_ENTRIES && 2 * entries > lines.size();
	}
}
