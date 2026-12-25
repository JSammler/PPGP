/** npm run wybory -- [wybory...] [--zmien reguła=wartość] [--ziarno tekst]. Bez argumentów: porównanie wszystkich z PKW. */
import { regula, zmienRegule } from '../src/index.ts';
import { paczkaKraju } from './dane.ts';
import { przelicz, WYBORY, type Raport, type Wybory } from './historia.ts';

const LISTA = Object.keys(WYBORY) as Wybory[];
const liczba = (n: number): string => n.toLocaleString('pl-PL');
const skrocona = (s: string, n = 58): string => {
  const k = s.replace(/^(KOALICYJNY )?KOMITET WYBORCZY (WYBORCÓW )?/, '');
  return k.length > n ? `${k.slice(0, n - 1)}…` : k;
};

function pomoc(blad?: string): never {
  if (blad) console.error(`${blad}\n`);
  console.log(`Użycie:
  npm run wybory                                      wszystkie wybory i zgodność z PKW
  npm run wybory -- sejm2023                          szczegóły jednych wyborów
  npm run wybory -- sejm2023 --zmien sejm.prog.koalicja=15   co by było, gdyby próg koalicji wynosił 15%
  npm run wybory -- rada_miasta2024 --ziarno abc      inne losowanie przy remisach

Wybory: ${LISTA.join(', ')}`);
  process.exit(blad ? 1 : 0);
}

let { reguly } = paczkaKraju('pl');
const wybrane: Wybory[] = [];
const zmiany: string[] = [];
let ziarno = '1';
const argumenty = process.argv.slice(2);
for (let i = 0; i < argumenty.length; i++) {
  const a = argumenty[i]!;
  if (a === '--ziarno') ziarno = argumenty[++i] ?? pomoc('Brak ziarna');
  else if (a === '--zmien') zmiany.push(argumenty[++i] ?? pomoc('Brak zmiany'));
  else if (a in WYBORY) wybrane.push(a as Wybory);
  else pomoc(a === '--pomoc' ? undefined : `Nieznany argument: ${a}`);
}

for (const zmiana of zmiany) {
  const m = /^([a-z-]+\.[a-zA-Z]+)((?:\.[a-zA-Z]+)*)=(.+)$/.exec(zmiana);
  if (!m || !reguly[m[1]!]) pomoc(`Nie rozumiem zmiany: ${zmiana}`);
  const [, id, sciezka, tekst] = m as unknown as [string, string, string, string];
  let nowa: unknown;
  try {
    nowa = JSON.parse(tekst);
  } catch {
    pomoc(`Zła wartość: ${tekst}`);
  }
  for (const wersja of reguly[id]!) {
    const wartosc = structuredClone(regula(reguly, id, wersja.od).wartosc);
    const klucze = sciezka.split('.').slice(1);
    const ostatni = klucze.pop();
    let cel = wartosc as Record<string, unknown>;
    for (const k of klucze) cel = cel[k] as Record<string, unknown>;
    if (ostatni && typeof cel?.[ostatni] !== typeof nowa) pomoc(`Reguła ${id} nie ma pola ${sciezka.slice(1)} takiego typu`);
    if (ostatni) cel[ostatni] = nowa;
    reguly = zmienRegule(reguly, id, wersja.od, ostatni ? wartosc : nowa, `zmiana z wiersza poleceń: ${zmiana}`);
  }
}

function szczegoly(r: Raport): void {
  if (r.ciala.length === 1) {
    const { dane, wynik } = r.ciala[0]!;
    const pkw = new Map<string, number>();
    for (const o of dane.oficjalne.values()) for (const [k, n] of o) pkw.set(k, (pkw.get(k) ?? 0) + n);
    if (wynik.uzytoProguZapasowego) console.log('  Użyto progów zapasowych.');
    console.log(`  ${'komitet'.padEnd(58)} ${'głosy'.padStart(11)} ${'%'.padStart(6)} ${'próg'.padStart(5)} mandaty  PKW`);
    for (const k of [...wynik.komitety].sort((a, b) => b.glosy - a.glosy)) {
      console.log(`  ${skrocona(k.id).padEnd(58)} ${liczba(k.glosy).padStart(11)} ${k.procent.toFixed(2).padStart(6)} ${`${k.prog}%`.padStart(5)} ${String(k.mandaty).padStart(7)} ${String(pkw.get(k.id) ?? 0).padStart(4)}`);
    }
    return;
  }
  const suma = new Map<string, number>();
  const dodaj = (k: string, n: number): void => void suma.set(k, (suma.get(k) ?? 0) + n);
  for (const { wynik } of r.ciala) for (const k of wynik.komitety) dodaj(k.id, k.mandaty);
  if (suma.size) {
    console.log('  Najwięcej mandatów:');
    for (const [k, n] of [...suma].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${String(n).padStart(6)}  ${skrocona(k)}`);
  }
}

let zle = 0;
for (const id of wybrane.length ? wybrane : LISTA) {
  const start = performance.now();
  const r = przelicz(id, reguly, ziarno);
  const ms = performance.now() - start;
  zle += r.roznice.length;
  const ocena = r.roznice.length ? `różnice względem PKW: ${r.roznice.length}` : 'zgodne z PKW';
  console.log(`${id.padEnd(21)} ${liczba(r.mandaty).padStart(6)} ${r.osoby.length ? "wybranych" : "mandatów "}  ${ocena}${r.losowe.length ? `; równa liczba głosów rozstrzygnięta inaczej: ${r.losowe.length / 2} okr.` : ''}  (${ms.toFixed(0)} ms)`);
  if (wybrane.length) szczegoly(r);
  for (const x of r.roznice.slice(0, wybrane.length ? 10 : 3)) if (!zmiany.length) console.log(`    ${x}`);
}
if (zle && zmiany.length) console.log('\nRóżnice są skutkiem zmienionych reguł.');
