package ch.gdevxy.gemumasuta.ruleset.adapter.out.resource;

import ch.gdevxy.gemumasuta.ruleset.Battlefield;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.AreaKind;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.AreaShape;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Measure;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Pool;
import ch.gdevxy.gemumasuta.ruleset.Battlefield.Scenery;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Grades;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.GameKey;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.FieldKind;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetSection;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.Words;
import ch.gdevxy.gemumasuta.ruleset.domain.Amount;
import ch.gdevxy.gemumasuta.ruleset.domain.Boxes;
import ch.gdevxy.gemumasuta.ruleset.domain.FightBlocks;
import ch.gdevxy.gemumasuta.ruleset.domain.FightRules;
import ch.gdevxy.gemumasuta.ruleset.domain.Game;
import ch.gdevxy.gemumasuta.ruleset.domain.Game.Availability;
import ch.gdevxy.gemumasuta.ruleset.domain.GradedBoxes;
import ch.gdevxy.gemumasuta.ruleset.domain.InitiativeRoll;
import ch.gdevxy.gemumasuta.ruleset.domain.NamedSteps;
import ch.gdevxy.gemumasuta.ruleset.domain.OwnRules;
import ch.gdevxy.gemumasuta.ruleset.domain.ShownNumber;
import ch.gdevxy.gemumasuta.ruleset.domain.ShownNumber.Counted;
import ch.gdevxy.gemumasuta.ruleset.domain.ShownNumber.Unit;
import ch.gdevxy.gemumasuta.ruleset.domain.ShownNumber.Written;
import ch.gdevxy.gemumasuta.ruleset.domain.Track;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/** A game as its file says it. Only what is nullable may be left out. */
record GameFile(GameKey key, String name, String setting, Availability availability, int position, boolean checkedAgainstRulebook, Words words,
		List<Section> sheet, Fight fight, Scenery scenery, CreatureSigns creatures, Guidance guidance) {

	Game toGame() {
		var battlefield = new Battlefield(fight.measure, fight.conditions, scenery, fight.areas.stream().map(Area::toKind).toList(), fight.pool);
		var system = new GameSystem(key, name, setting, checkedAgainstRulebook, sheet.stream().map(Section::toSection).toList(), fight.turnOrder, words,
				battlefield, guidance.writing, guidance.people, guidance.places);
		return new Game(system, creatures, fight.toRules(), availability, position);
	}

	record Guidance(String writing, String people, String places) {
	}

	record Section(String label, List<Field> fields) {

		SheetSection toSection() {
			return new SheetSection(label, fields.stream().map(Field::toField).toList());
		}
	}

	record Field(String key, String label, FieldKind kind, @Nullable List<String> options, @Nullable Integer least, @Nullable Integer most) {

		SheetField toField() {
			return new SheetField(key, label, kind, orNone(options), least, most);
		}
	}

	/** Either {@code blocks}, or the name of {@code ownRules} written in Java. */
	record Fight(TurnOrder turnOrder, Measure measure, List<String> conditions, List<Area> areas, @Nullable Pool pool, @Nullable Blocks blocks,
			@Nullable String ownRules) {

		FightRules toRules() {
			if ((blocks == null) == (ownRules == null)) {
				throw new IllegalArgumentException("a fight needs either blocks or ownRules");
			}
			return blocks != null ? blocks.toRules()
					: OwnRules.called(ownRules).orElseThrow(() -> new IllegalArgumentException("nobody wrote the rules \"%s\"".formatted(ownRules)));
		}
	}

	record Area(String name, AreaShape shape, int size, @Nullable Integer width) {

		AreaKind toKind() {
			return width == null ? new AreaKind(name, shape, size) : new AreaKind(name, shape, size, width);
		}
	}

	record Blocks(List<Damage> damage, @Nullable Roll initiative, List<Number> numbers) {

		FightBlocks toRules() {
			return new FightBlocks(damage.stream().map(Damage::toTrack).toList(), initiative == null ? null : initiative.toRoll(),
					numbers.stream().map(Number::toNumber).toList());
		}
	}

	record Damage(@Nullable BoxCount boxes, @Nullable GradedBoxCount gradedBoxes, @Nullable NamedSteps steps) {

		Track toTrack() {
			if (Stream.of(boxes, gradedBoxes, steps).filter(Objects::nonNull).count() != 1) {
				throw new IllegalArgumentException("damage is counted either in boxes, graded boxes or steps");
			}
			if (boxes != null) {
				return boxes.toBoxes();
			}
			return gradedBoxes != null ? gradedBoxes.toBoxes() : steps;
		}
	}

	record BoxCount(String key, String label, Sum count, Boxes.Share badlyHurtFrom) {

		Boxes toBoxes() {
			return new Boxes(key, label, count.toAmount(), badlyHurtFrom);
		}
	}

	/** @param decides true when it is left out */
	record GradedBoxCount(String key, String label, Sum count, Grades grades, @Nullable Boolean decides) {

		GradedBoxes toBoxes() {
			return new GradedBoxes(key, label, count.toAmount(), grades, !Boolean.FALSE.equals(decides));
		}
	}

	record Roll(Sum amount, Sum dice, int sides, boolean together) {

		InitiativeRoll toRoll() {
			return new InitiativeRoll(amount.toAmount(), dice.toAmount(), sides, together);
		}
	}

	record Sum(@Nullable Integer fixed, @Nullable List<Part> plus, @Nullable Integer atLeast, @Nullable String overruledBy) {

		Amount toAmount() {
			if (fixed == null && plus == null) {
				throw new IllegalArgumentException("an amount needs a fixed number or fields to add");
			}
			return new Amount(fixed == null ? 0 : fixed, orNone(plus).stream().map(Part::toPart).toList(), atLeast, overruledBy);
		}
	}

	record Part(String field, int whenEmpty, @Nullable Boolean halved) {

		Amount.Part toPart() {
			return new Amount.Part(field, whenEmpty, Boolean.TRUE.equals(halved));
		}
	}

	/** Either an {@code amount}, with a {@code unit} or without, or the {@code text} of a field. */
	record Number(String label, @Nullable Sum amount, @Nullable Unit unit, @Nullable String text, @Nullable String whenEmpty) {

		ShownNumber toNumber() {
			if ((amount == null) == (text == null) || text != null && unit != null || amount != null && whenEmpty != null) {
				throw new IllegalArgumentException("\"%s\" needs either an amount, perhaps with a unit, or a text, perhaps with something for when it is empty"
						.formatted(label));
			}
			return amount != null ? new Counted(label, amount.toAmount(), unit) : new Written(label, text, whenEmpty);
		}
	}

	private static <T> List<T> orNone(@Nullable List<T> list) {
		return list == null ? List.of() : list;
	}
}
