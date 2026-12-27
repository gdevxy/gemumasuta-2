package ch.gdevxy.gemumasuta.world.application;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.bookshelf.PageRef;
import ch.gdevxy.gemumasuta.shared.GmId;
import ch.gdevxy.gemumasuta.world.WorldView.PersonView;
import ch.gdevxy.gemumasuta.world.domain.Person;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** The pages people come from, as the game master has them on the shelf now. A page of a book they do not have is no source. */
@Component
@RequiredArgsConstructor
class Sources {

	private final Bookshelf bookshelf;

	/** @return null when this game master has no such page */
	Place checked(GmId gm, Place source) {
		return source == null || bookshelf.find(gm, List.of(source)).isEmpty() ? null : source;
	}

	PersonView view(GmId gm, Person person) {
		return views(gm, List.of(person)).getFirst();
	}

	List<PersonView> views(GmId gm, List<Person> people) {
		var pages = pages(gm, people.stream().map(Person::source).filter(Objects::nonNull).distinct().toList());
		return people.stream().map(person -> Views.of(person, person.source() == null ? null : pages.get(person.source()))).toList();
	}

	private Map<Place, PageRef> pages(GmId gm, List<Place> places) {
		return places.isEmpty() ? Map.of()
				: bookshelf.find(gm, places).stream().collect(Collectors.toMap(page -> new Place(page.bookId(), page.page()), Function.identity()));
	}
}
