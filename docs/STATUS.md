# Status

**Etap 1 (dane): gotowy z lukami, czeka na akceptację.** Kodu gry jeszcze nie ma.

- Plan i ryzyka: `docs/PLAN.md`
- Źródła: `docs/DATA_SOURCES.md`; jakość i pochodzenie danych: `docs/DATA_QUALITY.md`
- Prawo, ustawy w toku: `docs/LAW.md`
- Decyzje: `DECISIONS.md`

## Uruchomienie
```bash
python3 -m venv .venv && .venv/bin/pip install -r data-pipeline/requirements.txt
.venv/bin/python data-pipeline/ppgp_data/build_all.py
.venv/bin/python -m pytest -q data-pipeline/tests
```
Potrzebny też program `pdftotext` (pakiet poppler-utils). Pobrane pliki nie są ściągane ponownie.

## Czego brakuje
- Dla poszczególnych powiatów: wykształcenie i mieszkania; dla 66 miast na prawach powiatu także budżety (BDL odrzuca zapytania). Budżety 314 powiatów ziemskich za 2025 r. są, z eksportu ręcznego.
- Poglądy wyborców z ESS (wymaga konta) i ważność tematów z CBOS: potrzebne w etapie 2.
- Budżet UE, fundusze dla Polski i zasady głosowania w Radzie: potrzebne w etapie 7.
- Pozycje programowe Rozwoju Plus, KKP i Centrum (nie ma ich w CHES).

## Otwarte
- Docelowy system operacyjny (zakładamy Windows).
- Druki 2704, 2705, 2080 czekają na podpis prezydenta (sprawdzone 25.12.2026); do gry liczy się stan na 1.01.2027.
- Sondaże i dane miesięczne odświeżyć po 1.01.2027, żeby start odpowiadał zamrożonej dacie.

## Następny krok
Etap 2 po akceptacji.
