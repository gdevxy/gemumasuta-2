package ch.gdevxy.gemumasuta.suggestion.adapter.out.persistence;

import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.Worlds.NewPerson;
import java.util.List;
import java.util.Map;
import java.util.UUID;

record StoredPerson(UUID id, String name, String role, Boolean group, String wants, String fears, String look, String voice, String hello,
		List<StoredLine> ask, List<StoredLine> push, String never, Map<String, String> sheet, List<StoredSkill> skills,
		List<StoredAttack> attacks, String gear) {

	static StoredPerson of(NewPerson person) {
		return new StoredPerson(person.id(), person.name(), person.role(), person.group(), person.wants(), person.fears(), person.look(),
				person.voice(), person.hello(), stored(person.ask()), stored(person.push()), person.never(), person.sheet(),
				person.skills().stream().map(skill -> new StoredSkill(skill.name(), skill.level())).toList(),
				person.attacks().stream().map(attack -> new StoredAttack(attack.name(), attack.effect())).toList(), person.gear());
	}

	NewPerson toPerson() {
		return new NewPerson(id, Missing.asEmpty(name), Missing.asEmpty(role), Boolean.TRUE.equals(group), Missing.asEmpty(wants),
				Missing.asEmpty(fears), Missing.asEmpty(look), Missing.asEmpty(voice), Missing.asEmpty(hello), lines(ask), lines(push),
				Missing.asEmpty(never), sheet == null ? Map.of() : sheet,
				Missing.toList(skills, skill -> new WorldView.Skill(Missing.asEmpty(skill.name), Missing.asEmpty(skill.level))),
				Missing.toList(attacks, attack -> new WorldView.Attack(Missing.asEmpty(attack.name), Missing.asEmpty(attack.effect))),
				Missing.asEmpty(gear));
	}

	private static List<StoredLine> stored(List<WorldView.Line> lines) {
		return lines.stream().map(line -> new StoredLine(line.topic(), line.say(), line.how())).toList();
	}

	private static List<WorldView.Line> lines(List<StoredLine> stored) {
		return Missing.toList(stored,
				line -> new WorldView.Line(Missing.asEmpty(line.topic), Missing.asEmpty(line.say), Missing.asEmpty(line.how)));
	}

	record StoredLine(String topic, String say, String how) {
	}

	record StoredSkill(String name, String level) {
	}

	record StoredAttack(String name, String effect) {
	}
}
