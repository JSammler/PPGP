from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW, OUT = ROOT / "data/raw", ROOT / "data/processed"


def zapisz(df, sciezka):
    sciezka.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(sciezka, index=False, lineterminator="\n")
    print(f"{sciezka.relative_to(ROOT)}: {len(df)} wierszy")
