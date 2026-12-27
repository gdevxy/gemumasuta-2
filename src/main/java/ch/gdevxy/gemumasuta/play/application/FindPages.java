package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.play.domain.Find;
import ch.gdevxy.gemumasuta.shared.GmId;
import java.util.Collection;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** The pages that describe finds, as the game master has them on the shelf now. */
@Component
@RequiredArgsConstructor
class FindPages {

	private final Bookshelf bookshelf;

	/** Without pages of books that this game master does not have. */
	Map<Place, PageRef> known(GmId gm, Collection<Find> finds) {
		var places = finds.stream().map(Find::page).filter(Objects::nonNull).distinct().toList();
		return places.isEmpty() ? Map.of()
				: bookshelf.find(gm, places).stream().collect(Collectors.toMap(page -> new Place(page.bookId(), page.page()), Function.identity()));
	}
}
