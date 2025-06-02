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
    return px / 37.7952755906


def pt_to_pixels(pt: float) -> float:
    return (pt * 4) / 3


def px_to_points(px: float) -> float:
    return px * 0.75


def cm_to_points(cm: float) -> float:
    return cm * 28.3464566929


def pt_to_centimeters(pt: float) -> float:
    return pt * 0.0352777778


def twips_to_centimeters(twips: int | float) -> float:
    return twips * 0.0017638889


def cm_to_twips(cm: float) -> float:
    return cm * 566.9291338583
