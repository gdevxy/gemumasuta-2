"""What a place can feel like: the time of day, the season and the weather."""
from dataclasses import dataclass
from itertools import product

TIMES = ("MORNING", "DAY", "EVENING", "NIGHT")
SEASONS = ("SPRING", "SUMMER", "AUTUMN", "WINTER")
WEATHERS = ("CLEAR", "RAIN", "SNOW", "FOG")


@dataclass(frozen=True)
class Air:
    time: str = "DAY"
    season: str = "SUMMER"
    weather: str = "CLEAR"

    @property
    def snowy(self):
        return self.season == "WINTER" and self.weather != "RAIN"

    @property
    def wet(self):
        return self.weather == "RAIN"

    @property
    def overcast(self):
        return self.weather != "CLEAR"

    @property
    def lamps(self):
        """How much of the lamps can be seen against the daylight."""
        if self.time in ("EVENING", "NIGHT"):
            return 1.0
        return 0.6 if self.time == "MORNING" or self.overcast else 0.0

    @property
    def name(self):
        return "-".join((self.time, self.season, self.weather)).lower()


def outdoors():
    """Snow falls in winter only."""
    return [Air(*one) for one in product(TIMES, SEASONS, WEATHERS) if one[2] != "SNOW" or one[1] == "WINTER"]


def indoors():
    return [Air(time) for time in TIMES]
