package ch.gdevxy.gemumasuta.suggestion.domain;

import ch.gdevxy.gemumasuta.script.Scripts.NewScene;
import java.util.List;

/**
 * A scene that refers to people and secrets by the id of an existing one, or by the name of one that is brought along.
 *
 * @param foes who the opponents are, in the order of the opponents in the fight
 */
public record SceneParcel(NewScene scene, List<String> people, List<String> secrets, List<String> foes) {
}
