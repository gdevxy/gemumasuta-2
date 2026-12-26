package ch.gdevxy.gemumasuta.suggestion.domain;

/** @param name what the assistant calls it, to refer to it from a scene */
public record Named<T>(String name, T what) {
}
