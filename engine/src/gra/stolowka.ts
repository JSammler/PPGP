/** Rozmowy przy obiedzie: lider siada obok kogoś z dowolnej partii i wybiera temat. Bez dnia lidera, ale przy stole mieszczą się najwyżej trzy rozmowy w turze. */
import { normalna, strumien } from '../losowosc.ts';
import type { Odpowiedz } from './akcje.ts';
import { osoba, type Czlowiek } from './osoby.ts';
import { faza } from './skutki.ts';
import { roznicaPogladow } from './spoleczenstwo.ts';
import { grajace, nazwaOsoby, ogranicz, partia, znajdz, type Druk, type StanGry, type Swiat } from './stan.ts';
import { ocenaDruku, wToku } from './ustawy.ts';
import { charakter, stosunek, zapamietajOsobie, zmienWiez } from './wiezi.ts';

const NA_TURE = 3;
const ODSTEP = 6;
const TEMATY = [
  { id: 'dom', polityczny: false, nazwa: 'Dom i codzienność', opis: 'Dzieci, remont, kolejka do lekarza. Trudno się o to pokłócić.' },
  { id: 'pasja', polityczny: false, nazwa: 'Po godzinach', opis: 'Mecz, ogródek, stary motocykl. Każdy ma coś, o czym opowie bez kartki.' },
  { id: 'region', polityczny: false, nazwa: 'Rodzinne strony', opis: 'Droga, której nie ma od dwudziestu lat, i najlepszy żurek w powiecie.' },
  { id: 'zgoda', polityczny: true, nazwa: 'Co nas łączy', opis: 'Szukacie spraw, w których Wasze partie mogłyby iść razem.' },
  { id: 'projekt', polityczny: true, nazwa: 'Najbliższa ustawa', opis: 'Pytasz wprost, co ich do niej przekonuje, a co drażni.' },
  { id: 'klub', polityczny: true, nazwa: 'Co słychać w klubie', opis: 'Kto z kim, przeciwko komu i dlaczego akurat w środę.' },
] as const;
type Temat = (typeof TEMATY)[number]['id'];
interface Wplyw { tekst: string; ile: number }

const licznik = (s: StanGry): number => { const o = partia(s, s.gracz).ostatnio; return o['stolowka/kiedy'] === s.tydzien ? (o['stolowka/ile'] ?? 0) : 0; };
const obcy = (w: Swiat, s: StanGry, x: Czlowiek): boolean => x.partia !== s.gracz && x.partia !== w.t.kraj.zbiorcza && grajace(w, s).some((p) => p.id === x.partia);
const najblizszy = (s: StanGry): Druk | undefined => [...wToku(s)].sort((a, b) => a.termin - b.termin)[0];
function przeszkoda(s: StanGry, x: Czlowiek | undefined): string | null {
  if (!x || x.o.id === partia(s, s.gracz).lider.id) return 'Tej osoby nie ma przy stole.';
  if (faza(s) === 'po') return 'Po wyborach wszyscy jedzą na mieście.';
  if (licznik(s) >= NA_TURE) return 'Obiad się skończył. Następne rozmowy w kolejnej turze.';
  const zostalo = ODSTEP - (s.tydzien - (partia(s, s.gracz).ostatnio[`stolowka/${x.o.id}`] ?? -99));
  return zostalo > 0 ? `Niedawno rozmawialiście. Wróć do tego za ${zostalo} tyg.` : null;
}
/** Co pomaga, a co przeszkadza w rozmowie na dany temat. Gracz widzi to samo, z czego liczy się wynik. */
function wplywy(w: Swiat, s: StanGry, x: Czlowiek, temat: Temat): Wplyw[] {
  const [ja, ch, l] = [partia(s, s.gracz), charakter(w, x.o), [] as Wplyw[]];
  const dodaj = (ile: number, tak: string, nie: string): void => { if (Math.abs(ile) >= 0.06) l.push({ ile, tekst: ile > 0 ? tak : nie }); };
  const slaby = (n: string): boolean => ch.slabosc.nazwa === n;
  dodaj(stosunek(s, x.o.id, ja.lider.id) / 110, 'Lubicie się', 'Jest między Wami uraza');
  if (obcy(w, s, x)) dodaj((ja.relacje[x.partia] ?? 0) / (temat === 'dom' || temat === 'pasja' || temat === 'region' ? 320 : 170), 'Dobre stosunki partii', 'Partie są skłócone');
  const zdatnosc = temat === 'zgoda' || temat === 'projekt' ? ja.lider.cechy.negocjacje : ja.lider.cechy.charyzma;
  dodaj((zdatnosc - 50) / 90, temat === 'zgoda' || temat === 'projekt' ? 'Umiesz negocjować' : 'Masz urok osobisty', temat === 'zgoda' || temat === 'projekt' ? 'Słabo negocjujesz' : 'Trudno Ci zagadać');
  switch (temat) {
    case 'dom': dodaj(0.45, 'Bezpieczny temat', ''); if (ch.cel.id === 'spokoj' || ch.cel.id === 'miasto') dodaj(0.3, 'Ceni spokój i dom', ''); if (x.o.ambicja > 70) dodaj(-0.3, '', 'Myśli tylko o karierze'); break;
    case 'pasja': dodaj(0.3, 'Każdy lubi mówić o sobie', ''); if (slaby('Próżność') || slaby('Gadulstwo')) dodaj(0.4, 'Uwielbia być słuchany', ''); if (slaby('Pamiętliwość')) dodaj(-0.2, '', 'Nieufnie traktuje pogawędki'); break;
    case 'region': if (x.o.region === ja.lider.region) dodaj(0.75, 'Pochodzicie z tych samych stron', ''); else dodaj(-0.1, '', 'Nie znasz tych okolic'); if (ch.cel.id === 'miasto') dodaj(0.5, 'Myśli o rodzinnym mieście', ''); break;
    case 'zgoda': if (obcy(w, s, x)) dodaj((1.5 - roznicaPogladow(w, s, s.gracz, x.partia)) * 0.7, 'Macie podobny program', 'Programy są daleko od siebie'); else dodaj(0.4, 'Zawsze jest coś wspólnego', ''); if (slaby('Porywczość')) dodaj(-0.3, '', 'Łatwo wybucha'); break;
    case 'projekt': if (ch.cel.id === 'ustawa') dodaj(0.55, 'Żyje pisaniem ustaw', ''); if (x.o.cechy.kompetencje > 62) dodaj(0.25, 'Zna szczegóły', ''); if (slaby('Upór')) dodaj(-0.45, '', 'Nie zmienia zdania'); if (slaby('Chaos w papierach')) dodaj(-0.25, '', 'Nie czyta projektów'); break;
    case 'klub': if (slaby('Gadulstwo') || slaby('Łatwowierność')) dodaj(0.6, 'Nie umie trzymać tajemnic', ''); dodaj((55 - x.o.lojalnosc) / 60, 'Ma dość własnego klubu', 'Jest wierny swojemu klubowi'); if (ch.cel.id === 'rewanz' || ch.cel.id === 'szczyt') dodaj(0.3, 'Ma z kimś rachunki', ''); break;
  }
  return l;
}
const suma = (l: readonly Wplyw[]): number => l.reduce((a, x) => a + x.ile, 0);
const tematyDla = (w: Swiat, s: StanGry, x: Czlowiek) => TEMATY.filter((t) => (t.id === 'projekt' ? !!najblizszy(s) && !!s.nastroje.pozycje[x.partia] : t.id === 'zgoda' ? x.partia !== s.gracz : t.id !== 'klub' || x.partia !== w.t.kraj.zbiorcza));

export function rozmowaPrzyStole(w: Swiat, s: StanGry, id: string, temat: string): Odpowiedz {
  const x = osoba(s, id);
  const nie = przeszkoda(s, x);
  if (nie || !x) return { ok: false, powod: nie ?? '' };
  const t = tematyDla(w, s, x).find((y) => y.id === temat);
  if (!t) return { ok: false, powod: 'O tym nie da się teraz porozmawiać.' };
  const ja = partia(s, s.gracz);
  const o = ja.ostatnio;
  for (const k of Object.keys(o)) if (/^stolowka\/./.test(k) && s.tydzien - o[k]! >= ODSTEP && k !== 'stolowka/ile') delete o[k];
  o['stolowka/ile'] = licznik(s) + 1; o['stolowka/kiedy'] = s.tydzien; o[`stolowka/${id}`] = s.tydzien;
  const wynik = suma(wplywy(w, s, x, t.id)) + 0.35 * normalna(strumien(s.ziarno, `stolowka/${s.tydzien}/${id}/${temat}`));
  const [kto, lider] = [nazwaOsoby(x.o), ja.lider.id];
  const inna = obcy(w, s, x) ? partia(s, x.partia) : null;
  // Zdanie lidera albo szefa klubu niesie się po całej partii
  const glos = x.lider ? 2 : Object.values(s.parlament.przewodniczacy).includes(id) ? 1.5 : 1;
  const zmien = (ile: number): void => { if (!inna) return; inna.relacje[ja.id] = ogranicz((inna.relacje[ja.id] ?? 0) + ile * glos, -100, 100); ja.relacje[inna.id] = ogranicz((ja.relacje[inna.id] ?? 0) + ile * glos, -100, 100); };
  const powod = t.polityczny ? 'szczera rozmowa przy obiedzie' : 'wspólny obiad';
  if (wynik > 0) {
    zmienWiez(s, lider, id, t.polityczny ? 10 : 8, powod); zmien(t.polityczny ? 2.5 : 1);
    zapamietajOsobie(s, id, `Obiad z liderem partii ${ja.skrot}: ${t.nazwa.toLocaleLowerCase('pl')}.`, 1);
    if (!inna && x.partia === ja.id) x.o.lojalnosc = ogranicz(x.o.lojalnosc + 2, 0, 100);
    return { ok: true, opis: `${kto}: ${odpowiedz(w, s, x, t.id)}` };
  }
  zmienWiez(s, lider, id, t.polityczny ? -7 : -2, t.polityczny ? 'kłótnia nad talerzem' : 'nieudana pogawędka');
  if (t.polityczny) { zmien(-2); zapamietajOsobie(s, id, `Kłótnia przy obiedzie z liderem partii ${ja.skrot}.`, -1); }
  return { ok: true, opis: `${kto}: ${{ dom: '„Przepraszam, muszę odebrać”. Telefon nie dzwonił.', pasja: '„Aha”. Zupa robi się nagle bardzo zajmująca.', region: '„Naprawdę? A kiedy ostatnio Was tam widziano”. Rozmowa gaśnie.', zgoda: '„Łączy nas ten stolik i nic więcej”. Pół sali słyszało.', projekt: '„Proszę najpierw to przeczytać”. Kompot dopijacie w milczeniu.', klub: '„To pytanie do rzecznika”. Sztućce lądują na tacy głośniej niż trzeba.' }[t.id]}` };
}
/** Udana rozmowa polityczna daje też wiedzę, której nie ma w gazetach. */
function odpowiedz(w: Swiat, s: StanGry, x: Czlowiek, temat: Temat): string {
  switch (temat) {
    case 'dom': return '„U mnie to samo, tylko z kotem”. Śmiejecie się tak, że ogląda się sąsiedni stolik.';
    case 'pasja': return '„Nikt mnie tu jeszcze o to nie zapytał”. Zdjęcia w telefonie oglądacie do deseru.';
    case 'region': return `„${znajdz(w.t.swiat.wojewodztwa, x.o.region, 'region').nazwa}? To trzeba zobaczyć jesienią”. Zaproszenie brzmi szczerze.`;
    case 'zgoda': return '„W dwóch sprawach powiedzielibyśmy to samo, tylko innymi słowami”. Umawiacie się, że to nie zostanie przy stole.';
    case 'projekt': {
      const d = najblizszy(s)!;
      const { powody } = ocenaDruku(w, s, d, x.partia);
      const [za, przeciw] = [powody.filter((p) => p.sila > 0).sort((a, b) => b.sila - a.sila)[0], powody.filter((p) => p.sila < 0).sort((a, b) => a.sila - b.sila)[0]];
      return `o projekcie „${d.nazwa}”: ${za ? `„Przekonuje nas jedno: ${za.tekst.toLocaleLowerCase('pl')}”. ` : '„Nic nas do niego nie ciągnie”. '}${przeciw ? `Najbardziej drażni: ${przeciw.tekst.toLocaleLowerCase('pl')}.` : 'Poważnych zastrzeżeń nie słychać.'}`;
    }
    case 'klub': {
      const plan = s.ludzie?.plany[x.partia];
      const nastroj = x.o.lojalnosc < 40 ? '„Szczerze? Trzyma mnie tu już tylko miejsce parkingowe”.' : x.o.lojalnosc < 65 ? '„Bywa różnie, ale na zewnątrz się uśmiechamy”.' : '„U nas spokój, aż nudno”.';
      return `${nastroj}${plan && x.partia !== s.gracz ? ` I ciszej: „${w.t.charaktery.plany.find((p) => p.id === plan.id)?.slad ?? 'Coś się szykuje'}”` : ''}`;
    }
  }
}
export function widokRozmowcy(w: Swiat, s: StanGry, id: string) {
  const x = osoba(s, id);
  if (!x) return null;
  const ch = charakter(w, x.o);
  return {
    id, zostalo: NA_TURE - licznik(s), przeszkoda: przeszkoda(s, x), stosunek: Math.round(stosunek(s, id, partia(s, s.gracz).lider.id)), usposobienie: ch.usposobienie, slabosc: ch.slabosc, region: znajdz(w.t.swiat.wojewodztwa, x.o.region, 'region').nazwa,
    tematy: tematyDla(w, s, x).map((t) => { const l = wplywy(w, s, x, t.id); const q = suma(l); return { ...t, opis: t.id === 'projekt' ? `„${najblizszy(s)!.nazwa}”. ${t.opis}` : t.opis, szansa: q > 0.45 ? 'dobra' as const : q > 0 ? 'niepewna' as const : 'slaba' as const, powody: l.sort((a, b) => Math.abs(b.ile) - Math.abs(a.ile)).slice(0, 3).map((y) => ({ tekst: y.tekst, za: y.ile > 0 })) }; }),
  };
}
