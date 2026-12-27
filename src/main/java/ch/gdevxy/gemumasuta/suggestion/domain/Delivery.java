package ch.gdevxy.gemumasuta.suggestion.domain;

/** What an assistant hands in, exactly as it came, so that it is recognised when it comes again. */
public sealed interface Delivery permits Parcel, Review {
}
