package ch.gdevxy.gemumasuta.world.domain;

public interface Secrets extends Belongings<Secret> {

	void update(Campaign campaign, Secret secret);
}
