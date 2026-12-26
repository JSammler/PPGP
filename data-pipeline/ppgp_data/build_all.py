"""Cały potok: python data-pipeline/ppgp_data/build_all.py [--bez-pobierania]"""
import subprocess
import sys
from pathlib import Path

KROKI = ["clean_pkw", "build_units", "clean_gus", "clean_politics", "clean_polls", "clean_opinia", "build_model", "build_swiat", "build_samorzad", "build_ue", "build_historia", "build_ruchy", "validate"]

if __name__ == "__main__":
    if "--bez-pobierania" not in sys.argv:
        KROKI = ["fetch", "fetch_api", *KROKI]
    for k in KROKI:
        print(f"== {k}", flush=True)
        subprocess.run([sys.executable, str(Path(__file__).with_name(k + ".py"))], check=True)
