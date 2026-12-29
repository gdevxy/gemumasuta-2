package ch.gdevxy.gemumasuta.ruleset.domain;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * A number that follows from a sheet, such as "8 and half of the body".
 *
 * @param atLeast holds also for what the sheet says itself
 * @param overruledBy a field that counts instead of everything else once somebody filled it in
 */
public record Amount(int fixed, List<Part> plus, @Nullable Integer atLeast, @Nullable String overruledBy) {

	/**
	 * @param whenEmpty counts where the field is empty or holds no number, and is halved like any other
	 * @param halved rounded up
	 */
	public record Part(String field, int whenEmpty, boolean halved) {

		private int of(Sheet sheet) {
			int number = sheet.number(field, whenEmpty);
			return halved ? Math.ceilDiv(number, 2) : number;
		}
	}

	int of(Sheet sheet) {
		int sum = fixed + plus.stream().mapToInt(part -> part.of(sheet)).sum();
		int number = overruledBy == null ? sum : sheet.number(overruledBy, sum);
		return atLeast == null ? number : Math.max(atLeast, number);
	}
}
