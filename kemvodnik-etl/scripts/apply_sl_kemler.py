#!/usr/bin/env python3
"""Apply authoritative Slovenian translations to kemler.json and Green Table 2 gases."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from config import DATA_PROCESSED_DIR

# Official ADR 2025 Slovenian Kemler / HIN code descriptions (98 codes)
KEMLER_SL: dict[str, str] = {
    "20": "Dušljiv plin ali plin brez dodatne nevarnosti",
    "22": "Globoko ohlajen utekočinjen plin, dušljiv",
    "223": "Globoko ohlajen utekočinjen plin, vnetljiv",
    "225": "Globoko ohlajen utekočinjen plin, oksidativen (pospešuje gorenje)",
    "23": "Vnetljiv plin",
    "238": "Vnetljiv, jedek plin",
    "239": "Vnetljiv plin, ki lahko samodejno povzroči burno reakcijo",
    "25": "Oksidativen plin (pospešuje gorenje)",
    "26": "Strupen plin",
    "263": "Strupen, vnetljiv plin",
    "265": "Strupen, oksidativen plin (pospešuje gorenje)",
    "268": "Strupen, jedek plin",
    "28": "Jedek plin",
    "30": "Vnetljiva tekočina (plamenišče med 23 °C in vključno 60 °C) ali vnetljiva tekočina ali trdna snov v staljenem stanju s plameniščem nad 60 °C, segreta na temperaturo enako ali višjo od plamenišča, ali samosegrevajoča se tekočina",
    "323": "Vnetljiva tekočina, ki reagira z vodo in sprošča vnetljive pline",
    "X323": "Vnetljiva tekočina, ki nevarno reagira z vodo in sprošča vnetljive pline",
    "33": "Zelo vnetljiva tekočina (plamenišče pod 23 °C)",
    "333": "Piroforna (samovnetljiva) tekočina",
    "X333": "Piroforna (samovnetljiva) tekočina, ki nevarno reagira z vodo",
    "336": "Zelo vnetljiva tekočina, strupena",
    "338": "Zelo vnetljiva tekočina, jedka",
    "X338": "Zelo vnetljiva tekočina, jedka, ki nevarno reagira z vodo",
    "339": "Zelo vnetljiva tekočina, ki lahko samodejno povzroči burno reakcijo",
    "36": "Vnetljiva tekočina (plamenišče med 23 °C in vključno 60 °C), rahlo strupena, ali samosegrevajoča se tekočina, strupena",
    "362": "Vnetljiva tekočina, strupena, ki reagira z vodo in sprošča vnetljive pline",
    "X362": "Vnetljiva tekočina, strupena, ki nevarno reagira z vodo in sprošča vnetljive pline",
    "368": "Vnetljiva tekočina, strupena, jedka",
    "38": "Vnetljiva tekočina (plamenišče med 23 °C in vključno 60 °C), rahlo jedka, ali samosegrevajoča se tekočina, jedka",
    "382": "Vnetljiva tekočina, jedka, ki reagira z vodo in sprošča vnetljive pline",
    "X382": "Vnetljiva tekočina, jedka, ki nevarno reagira z vodo in sprošča vnetljive pline",
    "39": "Vnetljiva tekočina, ki lahko samodejno povzroči burno reakcijo",
    "40": "Vnetljiva trdna snov ali samoreaktivna snov ali samosegrevajoča se snov ali polimerizirajoča snov",
    "423": "Trdna snov, ki reagira z vodo in sprošča vnetljive pline, ali vnetljiva trdna snov, ki reagira z vodo in sprošča vnetljive pline, ali samosegrevajoča se trdna snov, ki reagira z vodo in sprošča vnetljive pline",
    "X423": "Trdna snov, ki nevarno reagira z vodo in sprošča vnetljive pline, ali vnetljiva trdna snov, ki nevarno reagira z vodo in sprošča vnetljive pline, ali samosegrevajoča se trdna snov, ki nevarno reagira z vodo in sprošča vnetljive pline",
    "43": "Samovnetljiva (piroforna) trdna snov",
    "X432": "Samovnetljiva (piroforna) trdna snov, ki nevarno reagira z vodo in sprošča vnetljive pline",
    "44": "Vnetljiva trdna snov v staljenem stanju pri povišani temperaturi",
    "446": "Vnetljiva trdna snov, strupena, v staljenem stanju pri povišani temperaturi",
    "46": "Vnetljiva ali samosegrevajoča se trdna snov, strupena",
    "462": "Strupena trdna snov, ki reagira z vodo in sprošča vnetljive pline",
    "X462": "Trdna snov, ki nevarno reagira z vodo in sprošča strupene pline",
    "48": "Vnetljiva ali samosegrevajoča se trdna snov, jedka",
    "482": "Jedka trdna snov, ki reagira z vodo in sprošča vnetljive pline",
    "X482": "Trdna snov, ki nevarno reagira z vodo in sprošča jedke pline",
    "50": "Oksidativna snov (pospešuje gorenje)",
    "539": "Vnetljiv organski peroksid",
    "55": "Močno oksidativna snov (močno pospešuje gorenje)",
    "556": "Močno oksidativna snov (pospešuje gorenje), strupena",
    "558": "Močno oksidativna snov (pospešuje gorenje), jedka",
    "559": "Močno oksidativna snov (pospešuje gorenje), ki lahko samodejno povzroči burno reakcijo",
    "56": "Oksidativna snov (pospešuje gorenje), strupena",
    "568": "Oksidativna snov (pospešuje gorenje), strupena, jedka",
    "58": "Oksidativna snov (pospešuje gorenje), jedka",
    "59": "Oksidativna snov (pospešuje gorenje), ki lahko samodejno povzroči burno reakcijo",
    "60": "Strupena ali rahlo strupena snov",
    "606": "Kužna (infektivna) snov",
    "623": "Strupena tekočina, ki reagira z vodo in sprošča vnetljive pline",
    "63": "Strupena snov, vnetljiva (plamenišče med 23 °C in vključno 60 °C)",
    "638": "Strupena snov, vnetljiva (plamenišče med 23 °C in vključno 60 °C), jedka",
    "639": "Strupena snov, vnetljiva (plamenišče ni višje od 60 °C), ki lahko samodejno povzroči burno reakcijo",
    "64": "Strupena trdna snov, vnetljiva ali samosegrevajoča se",
    "642": "Strupena trdna snov, ki reagira z vodo in sprošča vnetljive pline",
    "65": "Strupena snov, oksidativna (pospešuje gorenje)",
    "66": "Zelo strupena snov",
    "663": "Zelo strupena snov, vnetljiva (plamenišče ni višje od 60 °C)",
    "664": "Zelo strupena trdna snov, vnetljiva ali samosegrevajoča se",
    "665": "Zelo strupena snov, oksidativna (pospešuje gorenje)",
    "668": "Zelo strupena snov, jedka",
    "X668": "Zelo strupena snov, jedka, ki nevarno reagira z vodo",
    "669": "Zelo strupena snov, ki lahko samodejno povzroči burno reakcijo",
    "68": "Strupena snov, jedka",
    "69": "Strupena ali rahlo strupena snov, ki lahko samodejno povzroči burno reakcijo",
    "70": "Radioaktivna snov",
    "768": "Radioaktivna snov, strupena, jedka",
    "78": "Radioaktivna snov, jedka",
    "80": "Jedka ali rahlo jedka snov",
    "X80": "Jedka ali rahlo jedka snov, ki nevarno reagira z vodo",
    "823": "Jedka tekočina, ki reagira z vodo in sprošča vnetljive pline",
    "83": "Jedka ali rahlo jedka snov, vnetljiva (plamenišče med 23 °C in vključno 60 °C)",
    "X83": "Jedka ali rahlo jedka snov, vnetljiva (plamenišče med 23 °C in vključno 60 °C), ki nevarno reagira z vodo",
    "836": "Jedka ali rahlo jedka snov, vnetljiva (plamenišče med 23 °C in vključno 60 °C) in strupena",
    "839": "Jedka ali rahlo jedka snov, vnetljiva (plamenišče med 23 °C in vključno 60 °C), ki lahko samodejno povzroči burno reakcijo",
    "X839": "Jedka ali rahlo jedka snov, vnetljiva (plamenišče med 23 °C in vključno 60 °C), ki lahko samodejno povzroči burno reakcijo in nevarno reagira z vodo",
    "84": "Jedka trdna snov, vnetljiva ali samosegrevajoča se",
    "842": "Jedka trdna snov, ki reagira z vodo in sprošča vnetljive pline",
    "85": "Jedka ali rahlo jedka snov, oksidativna (pospešuje gorenje)",
    "856": "Jedka ali rahlo jedka snov, oksidativna (pospešuje gorenje) in strupena",
    "86": "Jedka ali rahlo jedka snov, strupena",
    "88": "Zelo jedka snov",
    "X88": "Zelo jedka snov, ki nevarno reagira z vodo",
    "883": "Zelo jedka snov, vnetljiva (plamenišče med 23 °C in vključno 60 °C)",
    "884": "Zelo jedka trdna snov, vnetljiva ali samosegrevajoča se",
    "885": "Zelo jedka snov, oksidativna (pospešuje gorenje)",
    "886": "Zelo jedka snov, strupena",
    "X886": "Zelo jedka snov, strupena, ki nevarno reagira z vodo",
    "89": "Jedka ali rahlo jedka snov, ki lahko samodejno povzroči burno reakcijo",
    "90": "Okolju nevarna snov; različne nevarne snovi",
    "99": "Različne nevarne snovi, ki se prevažajo pri povišani temperaturi",
}

GAS_NAME_SL: dict[str, str] = {
    "Bromine": "Brom",
    "Chlorine": "Klor",
    "Hydrogen bromide": "Vodikov bromid",
    "Hydrogen chloride": "Vodikov klorid",
    "Hydrogen cyanide": "Vodikov cianid",
    "Hydrogen fluoride": "Vodikov fluorid",
    "Hydrogen iodide": "Vodikov jodid",
    "Hydrogen sulfide": "Vodikov sulfid",
    "Ammonia": "Amoniak",
    "Nitrogen dioxide": "Dušikov dioksid",
    "Phosphine": "Fosfin",
    "Sulfur dioxide": "Žveplov dioksid",
}


def main() -> int:
    kemler_path = DATA_PROCESSED_DIR / "kemler.json"
    kdata = json.loads(kemler_path.read_text(encoding="utf-8"))
    missing = []
    for rec in kdata["records"]:
        code = rec["code"]
        if code in KEMLER_SL:
            rec["description_sl"] = KEMLER_SL[code]
        else:
            missing.append(code)
    if missing:
        print(f"ERROR: Missing Slovenian Kemler translations for: {missing}", file=sys.stderr)
        return 1
    kemler_path.write_text(json.dumps(kdata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Updated {len(kdata['records'])} Kemler codes with Slovenian descriptions.")

    # Also update generated_gases_sl in erg_green.json
    green_path = DATA_PROCESSED_DIR / "erg_green.json"
    gdata = json.loads(green_path.read_text(encoding="utf-8"))
    gas_updated = 0
    for rec in gdata["records"]:
        g_en = rec.get("generated_gases_en", "")
        if g_en:
            g_sl = g_en
            for en_name, sl_name in GAS_NAME_SL.items():
                g_sl = g_sl.replace(f"({en_name})", f"({sl_name})")
            rec["generated_gases_sl"] = g_sl
            gas_updated += 1
    green_path.write_text(json.dumps(gdata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Updated {gas_updated} Green Table 2 gas descriptions in Slovenian.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
