package ch.gdevxy.gemumasuta.world.adapter.out.persistence;

import ch.gdevxy.gemumasuta.bookshelf.Bookshelf.Place;
import ch.gdevxy.gemumasuta.world.WorldView;
import ch.gdevxy.gemumasuta.world.domain.Person;
import ch.gdevxy.gemumasuta.world.domain.Profile;
import java.util.List;
import java.util.Map;
import java.util.UUID;

record StoredPerson(String name, String role, Boolean group, String wants, String fears, String look, String voice,
		String hello, List<Line> ask, List<Line> push, String never, Map<String, String> sheet, List<Skill> skills, List<Attack> attacks,
		String gear, UUID portrait, Source source) {

	StoredPerson {
		name = Missing.asEmpty(name);
		role = Missing.asEmpty(role);
		group = group != null && group;
		wants = Missing.asEmpty(wants);
		fears = Missing.asEmpty(fears);
		look = Missing.asEmpty(look);
		voice = Missing.asEmpty(voice);
		hello = Missing.asEmpty(hello);
		ask = Missing.asEmpty(ask);
		push = Missing.asEmpty(push);
		never = Missing.asEmpty(never);
		sheet = sheet == null ? Map.of() : sheet;
		skills = Missing.asEmpty(skills);
		attacks = Missing.asEmpty(attacks);
		gear = Missing.asEmpty(gear);
	}

	record Line(String topic, String say, String how) {

		Line {
			topic = Missing.asEmpty(topic);
			say = Missing.asEmpty(say);
			how = Missing.asEmpty(how);
		}

		static List<Line> of(List<WorldView.Line> lines) {
			return lines.stream().map(line -> new Line(line.topic(), line.say(), line.how())).toList();
		}

		static List<WorldView.Line> toLines(List<Line> lines) {
			return lines.stream().map(line -> new WorldView.Line(line.topic, line.say, line.how)).toList();
		}
	}

	record Skill(String name, String level) {

		Skill {
			name = Missing.asEmpty(name);
			level = Missing.asEmpty(level);
		}
	}

	record Attack(String name, String effect) {

		Attack {
			name = Missing.asEmpty(name);
			effect = Missing.asEmpty(effect);
		}
	}

	record Source(UUID book, int page) {

		static Source of(Place place) {
			return place == null ? null : new Source(place.book(), place.page());
		}
	}

	static StoredPerson of(Person person) {
		var profile = person.profile();
		return new StoredPerson(profile.name(), profile.role(), profile.group(), profile.wants(), profile.fears(),
				profile.look(), profile.voice(), profile.hello(), Line.of(profile.ask()), Line.of(profile.push()),
				profile.never(), profile.sheet(),
				profile.skills().stream().map(skill -> new Skill(skill.name(), skill.level())).toList(),
				profile.attacks().stream().map(attack -> new Attack(attack.name(), attack.effect())).toList(),
				profile.gear(), person.portrait(), Source.of(person.source()));
	}

	Person toPerson(UUID id, long version) {
		var profile = new Profile(name, role, group, wants, fears, look, voice, hello, Line.toLines(ask),
				Line.toLines(push), never, sheet,
				skills.stream().map(skill -> new WorldView.Skill(skill.name, skill.level)).toList(),
				attacks.stream().map(attack -> new WorldView.Attack(attack.name, attack.effect)).toList(), gear);
		return new Person(id, profile, portrait, source == null ? null : new Place(source.book, source.page), version);
	}
}
