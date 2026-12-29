package ch.gdevxy.gemumasuta.ruleset.domain;

import ch.gdevxy.gemumasuta.ruleset.CombatProfile;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.DamageTrack;
import ch.gdevxy.gemumasuta.ruleset.CombatProfile.Derived;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

class DrawSteel implements FightRules {

	private static final int AVERAGE_SPEED = 5;
	private static final int STAMINA_PER_LEVEL = 10;

	private static final List<String> CHARACTERISTICS = List.of("Might", "Agility", "Reason", "Intuition", "Presence");

	@Override
	public CombatProfile combatProfile(Sheet sheet) {
		int stamina = sheet.number("stamina", usualStamina(sheet));
		return new CombatProfile(List.of(DamageTrack.pool("stamina", "Stamina", stamina, windedAt(sheet, stamina))), null, numbers(sheet), space(sheet), isMinion(sheet));
	}

	/** Minions are never winded: they go straight down. */
	private static int windedAt(Sheet sheet, int stamina) {
		return isMinion(sheet) ? stamina : Math.ceilDiv(stamina, 2);
	}

	private static boolean isMinion(Sheet sheet) {
		return organization(sheet).equals("Minion");
	}

	/** What most creatures of that level, role and organization have. */
	private static int usualStamina(Sheet sheet) {
		var role = sheet.text("role").orElse("");
		int forRole = switch (organization(sheet)) {
			case "Leader", "Solo" -> 30;
			default -> switch (role) {
				case "Brute", "Defender" -> 30;
				case "Ambusher", "Harrier", "Mount", "Support" -> 20;
				case "Artillery", "Controller", "Hexer" -> 10;
				default -> 0;
			};
		};
		double forOrganization = switch (organization(sheet)) {
			case "Minion" -> 0.125;
			case "Horde" -> 0.5;
			case "Elite", "Leader" -> 2;
			case "Solo" -> 5;
			default -> 1;
		};
		return (int) Math.ceil((STAMINA_PER_LEVEL * sheet.number("level", 1) + forRole) * forOrganization);
	}

	private static List<Derived> numbers(Sheet sheet) {
		var numbers = new ArrayList<Derived>();
		numbers.add(new Derived("Speed", sheet.number("speed", AVERAGE_SPEED) + sheet.text("movement").map(movement -> ", " + movement).orElse("")));
		numbers.add(new Derived("Stability", String.valueOf(sheet.number("stability", 0))));
		numbers.add(new Derived("Free strike", String.valueOf(sheet.number("freeStrike", 1))));
		numbers.add(new Derived("Characteristics", CHARACTERISTICS.stream()
				.map(name -> name + " " + Sheet.signed(sheet.number(name.toLowerCase(Locale.ROOT), 0))).collect(Collectors.joining(", "))));
		sheet.text("immunity").ifPresent(immunity -> numbers.add(new Derived("Immunity", immunity)));
		sheet.text("weakness").ifPresent(weakness -> numbers.add(new Derived("Weakness", weakness)));
		sheet.text("captain").ifPresent(captain -> numbers.add(new Derived("With captain", captain)));
		return List.copyOf(numbers);
	}

	private static String organization(Sheet sheet) {
		return sheet.text("organization").orElse("Platoon");
	}

	/** Everybody of size 1 takes one square, whether they are 1T or 1L. */
	private static int space(Sheet sheet) {
		return sheet.text("size").map(size -> size.charAt(0) - '0').orElse(1);
	}
}
