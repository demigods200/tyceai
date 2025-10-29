import math


def round_down(value: float, ndigits: int = 0) -> float:
    return math.floor(value * pow(10, ndigits)) / pow(10.0, ndigits)


def twips_to_pt(twips: int | float) -> float:
    return twips // 20


def pt_to_twips(pt: float) -> float:
    return pt * 20


def twips_to_pixels(twips: int | float) -> float:
    return twips // 15


def px_to_twips(px: float) -> int:
    if not px:
        return 0
    return round(px * 15)


def cm_to_pixels(cm: float) -> float:
    return cm * 37.7952755906


def px_to_centimeters(px: float) -> float:
    return round_down(px / 37.7952755906, 2)


def pt_to_pixels(pt: float) -> float:
    return (pt * 4) / 3


def px_to_points(px: float) -> float:
    return px * 0.75


def cm_to_points(cm: float) -> float:
    return cm * 28.3464566929


def pt_to_centimeters(pt: float) -> float:
    return round_down(pt * 0.0352777778, 2)


def twips_to_centimeters(twips: int | float) -> float:
    return round_down(twips * 0.0017638889, 2)


def cm_to_twips(cm: float) -> float:
    return cm * 566.9291338583


def emu_to_centimeters(emu: int | float) -> float:
    return round(emu / 360000, 4)


def emu_to_pixels(emu: int | float) -> int:
    return round(emu / 9525)
