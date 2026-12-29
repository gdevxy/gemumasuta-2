package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.Battlefield;
import ch.gdevxy.gemumasuta.ruleset.CreatureSigns;
import ch.gdevxy.gemumasuta.ruleset.GameSystem;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.FieldKind;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.SheetField;
import ch.gdevxy.gemumasuta.ruleset.GameSystem.TurnOrder;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.regex.PatternSyntaxException;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/** Finds what would only go wrong at the table. */
public final class GameCheck {

	/** {@link Sheet} reads no longer numbers. */
	private static final int LARGEST_NUMBER = 999;

	private final Map<String, SheetField> fields = new LinkedHashMap<>();
	private final List<String> flaws = new ArrayList<>();

	private GameCheck() {
	}

	public static List<String> flawsOf(Game game) {
		var check = new GameCheck();
		check.system(game.system());
		check.battlefield(game.system().battlefield());
		check.creatures(game.creatureSigns());
		if (game.fight() instanceof FightBlocks blocks) {
			check.fight(blocks, game.system().turnOrder());
		}
		return List.copyOf(check.flaws);
	}

	private void system(GameSystem system) {
		filled("name", system.name());
		filled("setting", system.setting());
		var words = system.words();
		Stream.of(words.player(), words.players(), words.gameMaster(), words.mission(), words.badlyHurt()).forEach(word -> filled("words", word));
		filled("guidance for writing", system.writingGuidance());
		filled("guidance for people", system.paintingGuidance());
		filled("guidance for places", system.sceneryGuidance());
		some("sheet", system.sheet());
		system.sheet().forEach(section -> {
			filled("label of a section", section.label());
			some("section \"%s\"".formatted(section.label()), section.fields());
			section.fields().forEach(this::field);
		});
	}

	private void field(SheetField field) {
		if (fields.put(field.key(), field) != null) {
			flaw("the sheet has \"%s\" twice", field.key());
		}
		filled("label of \"%s\"".formatted(field.key()), field.label());
		boolean number = field.kind() == FieldKind.NUMBER;
		if (number != (field.least() != null && field.most() != null) || !number && (field.least() != null || field.most() != null)) {
			flaw("\"%s\" needs a least and a most value if it is a number, and only then", field.key());
		} else if (number && (field.least() > field.most() || field.least() < -LARGEST_NUMBER || field.most() > LARGEST_NUMBER)) {
			flaw("\"%s\" cannot go from %d to %d", field.key(), field.least(), field.most());
		}
		if ((field.kind() == FieldKind.CHOICE) == field.options().isEmpty()) {
			flaw("\"%s\" needs options if it is a choice, and only then", field.key());
		}
		different("options of \"%s\"".formatted(field.key()), field.options());
	}

	private void battlefield(Battlefield field) {
		filled("unit", field.measure().unit());
		positive("length of a square", field.measure().perSquare());
		Map.of("conditions", field.conditions(), "moods", field.scenery().moods(), "grounds", field.scenery().grounds(), "things", field.scenery().things())
				.forEach((what, names) -> {
					some(what, names);
					different(what, names);
				});
		some("areas", field.areas());
		field.areas().forEach(area -> {
			filled("name of an area", area.name());
			positive("size of \"%s\"".formatted(area.name()), area.size());
			positive("width of \"%s\"".formatted(area.name()), area.width());
		});
	}

	private void creatures(CreatureSigns creatures) {
		creatures.signs().forEach(sign -> {
			try {
				Pattern.compile(sign);
			} catch (PatternSyntaxException e) {
				flaw("the sign of a creature \"%s\" cannot be read: %s", sign, e.getDescription());
			}
		});
		if (creatures.enough() < 1 || creatures.enough() > creatures.signs().size()) {
			flaw("%d of %d signs cannot be enough for a creature", creatures.enough(), creatures.signs().size());
		}
	}

	private void fight(FightBlocks fight, TurnOrder order) {
		some("damage tracks", fight.tracks());
		different("damage tracks", fight.tracks().stream().map(Track::key).toList());
		fight.tracks().forEach(this::track);
		if (fight.tracks().stream().allMatch(track -> track instanceof GradedBoxes boxes && !boxes.decides())) {
			flaw("damage tracks: nothing decides who is out");
		}
		fight.numbers().forEach(this::number);
		var initiative = fight.initiative();
		if ((order == TurnOrder.INITIATIVE) != (initiative != null)) {
			flaw("a game needs an initiative if it decides whose turn it is, and only then");
		}
		if (initiative != null) {
			amount("initiative", initiative.amount());
			amount("initiative dice", initiative.dice());
			positive("sides of an initiative die", initiative.sides());
		}
	}

	private void track(Track track) {
		filled("label of a damage track", track.label());
		switch (track) {
			case Boxes boxes -> {
				amount(boxes.label(), boxes.count());
				var share = boxes.badlyHurtFrom();
				if (share.parts() < 1 || share.of() < share.parts()) {
					flaw("%s: nobody is badly hurt from %d of %d", boxes.label(), share.parts(), share.of());
				}
			}
			case GradedBoxes boxes -> {
				amount(boxes.label(), boxes.count());
				different("names of the two kinds in " + boxes.label(), List.of(boxes.grades().lighter(), boxes.grades().graver()));
			}
			case NamedSteps steps -> {
				different(steps.label(), steps.steps());
				if (!steps.steps().contains(steps.badlyHurtFrom())) {
					flaw("%s has no step \"%s\"", steps.label(), steps.badlyHurtFrom());
				}
			}
		}
	}

	private void number(ShownNumber number) {
		filled("label of a number", number.label());
		switch (number) {
			case ShownNumber.Counted counted -> amount(counted.label(), counted.amount());
			case ShownNumber.Written written -> {
				known(written.label(), written.field());
				var field = fields.get(written.field());
				if (field != null && field.kind() == FieldKind.CHOICE && written.whenEmpty() != null && !field.options().contains(written.whenEmpty())) {
					flaw("%s: \"%s\" has no option \"%s\"", written.label(), written.field(), written.whenEmpty());
				}
			}
		}
	}

	private void amount(String what, Amount amount) {
		amount.plus().forEach(part -> knownNumber(what, part.field()));
		if (amount.overruledBy() != null) {
			knownNumber(what, amount.overruledBy());
		}
	}

	private void knownNumber(String what, String field) {
		known(what, field);
		if (fields.containsKey(field) && fields.get(field).kind() != FieldKind.NUMBER) {
			flaw("%s: \"%s\" is not a number", what, field);
		}
	}

	private void known(String what, String field) {
		if (!fields.containsKey(field)) {
			flaw("%s: the sheet has no \"%s\"", what, field);
		}
	}

	private void filled(String what, @Nullable String text) {
		if (text == null || text.isBlank()) {
			flaw("%s is empty", what);
		}
	}

	private void some(String what, List<?> list) {
		if (list.isEmpty()) {
			flaw("%s: there is nothing", what);
		}
	}

	private void different(String what, List<String> names) {
		if (new HashSet<>(names).size() < names.size() || names.stream().anyMatch(String::isBlank)) {
			flaw("%s: every one needs a name of its own", what);
		}
	}

	private void positive(String what, int number) {
		if (number < 1) {
			flaw("%s cannot be %d", what, number);
		}
	}

	private void flaw(String message, Object... details) {
		flaws.add(message.formatted(details));
	}
}
