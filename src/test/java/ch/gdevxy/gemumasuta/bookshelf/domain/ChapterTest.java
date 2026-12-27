package ch.gdevxy.gemumasuta.bookshelf.domain;

import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.bookshelf.domain.BookText.Entry;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ChapterTest {

	@Test
	void chapters_lie_inside_those_above_them() {
		var tree = Chapter.tree(List.of(new Entry("Kitchens", 0, 3), new Entry("Kettles", 1, 4), new Entry("Copper", 2, 4), new Entry("Ladles", 1, 6), new Entry("Baths", 0, 9)),
				Map.of(4, "2"));

		assertThat(tree).extracting(Chapter::title).containsExactly("Kitchens", "Baths");
		assertThat(tree.getFirst().chapters()).extracting(Chapter::title).containsExactly("Kettles", "Ladles");
		assertThat(tree.getFirst().chapters().getFirst()).returns("2", Chapter::printed).extracting(chapter -> chapter.chapters().getFirst().title()).isEqualTo("Copper");
	}

	@Test
	void a_step_that_is_left_out_does_no_harm() {
		assertThat(Chapter.tree(List.of(new Entry("Copper", 2, 1), new Entry("Kitchens", 0, 2)), Map.of())).extracting(Chapter::title).containsExactly("Copper", "Kitchens");
	}
}
