package ch.gdevxy.gemumasuta.world.domain;

public interface People extends Belongings<Person> {

	void update(Campaign campaign, Person person);
}
