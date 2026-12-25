package ch.gdevxy.gemumasuta.play.application;

import ch.gdevxy.gemumasuta.illustration.MapPictures;
import ch.gdevxy.gemumasuta.illustration.MapPictures.Area;
import ch.gdevxy.gemumasuta.play.domain.BattleRepository;
import ch.gdevxy.gemumasuta.script.BattleMap;
import ch.gdevxy.gemumasuta.script.Room;
import ch.gdevxy.gemumasuta.shared.NotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Deliberately not transactional: painting a picture must not hold a database connection. */
@Service
@RequiredArgsConstructor
public class TablePictures {

	private final BattleRepository battles;
	private final MapPictures pictures;

	public byte[] of(String code) {
		var battle = battles.findRunning(code).filter(running -> running.map().pictureId() != null)
				.orElseThrow(() -> new NotFoundException("Picture"));
		var map = battle.map();
		return pictures.darkened(battle.owner(), map.pictureId(), map.unexploredRooms().stream().map(room -> areaOf(room, map)).toList());
	}

	private static Area areaOf(Room room, BattleMap map) {
		double width = map.width();
		double height = map.height();
		return new Area(room.x() / width, room.y() / height, room.w() / width, room.h() / height);
	}
}
