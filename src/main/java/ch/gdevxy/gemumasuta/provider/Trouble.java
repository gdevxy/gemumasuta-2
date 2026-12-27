package ch.gdevxy.gemumasuta.provider;

/** Why a provider did not answer. Only UNKNOWN may have cost something. */
public enum Trouble {

	/** The key itself is wrong, revoked or expired. */
	KEY_REFUSED,
	/** The key is fine, but it or its account may not do this yet. */
	NOT_ALLOWED,
	/** The provider does this only for accounts that pay. */
	NO_BILLING,
	NO_CREDIT,
	/** Nothing more until tomorrow. */
	DAY_USED_UP,
	BUSY,
	TURNED_DOWN,
	UNREACHABLE,
	UNKNOWN
}
