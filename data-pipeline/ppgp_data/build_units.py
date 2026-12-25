"""Tabela 380 powiatów i 16 województw oraz uproszczone granice (TopoJSON) -> data/processed/jednostki"""
import json

import pandas as pd
import topojson

from common import OUT, RAW, zapisz

def main():
    f = json.loads((RAW / "granice/powiaty.json").read_text())["features"]
    w = {x["properties"]["JPT_KOD_JE"]: x["properties"]["JPT_NAZWA_"] for x in json.loads((RAW / "granice/wojewodztwa.json").read_text())["features"]}
    F = pd.read_csv(OUT / "wybory/frekwencja.csv", dtype={"jednostka": str})
    S = pd.read_csv(OUT / "wybory/senat.csv", dtype={"jednostka": str})

    def okreg(wybory):
        return F[F.wybory == wybory].groupby("jednostka").okreg.agg(lambda s: "|".join(map(str, sorted(set(s)))))

    sejm, pe, sejmik = okreg("sejm2023"), okreg("pe2024"), okreg("sejmik2024")
    senat = S[S.rok == 2023].groupby("jednostka").okreg.agg(lambda s: "|".join(map(str, sorted(set(s)))))
    wiersze = []
    for x in f:
        t, n = x["properties"]["JPT_KOD_JE"], x["properties"]["JPT_NAZWA_"]
        wiersze.append((t, n.removeprefix("powiat "), "miasto" if int(t[2:]) > 60 else "powiat", t[:2], w[t[:2]], sejm[t], senat[t], pe[t], sejmik[t]))
        x["properties"] = {"t": t}
    d = pd.DataFrame(wiersze, columns=["teryt", "nazwa", "typ", "woj", "wojewodztwo", "okreg_sejm", "okreg_senat", "okreg_pe", "okreg_sejmik"]).sort_values("teryt")
    zapisz(d, OUT / "jednostki/powiaty.csv")
    topo = topojson.Topology({"type": "FeatureCollection", "features": sorted(f, key=lambda x: x["properties"]["t"])},
                             object_name="powiaty", prequantize=1e5, toposimplify=0.004, prevent_oversimplify=True)
    p = OUT / "jednostki/powiaty.topojson"
    p.write_text(topo.to_json())
    print(p.name, p.stat().st_size, "bajtów")


if __name__ == "__main__":
    main()
