package ch.gdevxy.gemumasuta.play.adapter.out;

import ch.gdevxy.gemumasuta.play.domain.Dice;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Component;

@Component
class RandomDice implements Dice {

	@Override
	public int roll(int sides) {
		return ThreadLocalRandom.current().nextInt(1, sides + 1);
	}
}
