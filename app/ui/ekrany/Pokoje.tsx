/** Co da się załatwić w poszczególnych miejscach budynku. Wszystko korzysta z tych samych poleceń co zwykłe ekrany, więc nic nie jest dostępne wyłącznie na piechotę. */
import type { Widok, WidokParlamentu } from '../../../engine/src/index.ts';
import { useState } from 'react';
import { Czlowiek, Info, Karta, Kropka, Pasek, uzyjDanych, uzyjGry, uzyjPartii, type Ekran } from '../czesci.tsx';
import { ETAP, GLOS, ile, koszt, MANDATY, tempo, TYGODNIE } from '../format.ts';
import { KartaAkcji } from './Dzialania.tsx';
import { Kuluary } from './Parlament.tsx';
import { Resort } from './Rzad.tsx';
import { Skrzynka } from './Skrzynka.tsx';

export type Otworz = (e: Ekran, start?: string) => void;
type Parl = { p: WidokParlamentu; otworz: Otworz };
const GLOSOWANE = ['podpisy', 'komisja', 'czytanie', 'druga', 'ponownie', 'weto'];
/** Stanowisko klubu, które warto usłyszeć: najbliższe głosowania najpierw. */
export const sprawyKlubu = (p: WidokParlamentu, klub: string) => p.druki.filter((d) => d.trwa && GLOSOWANE.includes(d.etap)).sort((a, b) => a.tygodni - b.tygodni).flatMap((d) => { const x = d.stanowiska.find((y) => y.partia === klub); return x ? [{ d, x }] : []; });

export function Biurko({ otworz }: { otworz: Otworz }) {
  const { v, wynik } = uzyjGry();
  const czeka = v.wydarzenia.length + v.sprawy.length + v.oferty.length;
  return <>{czeka || wynik ? <Skrzynka /> : <p>Blat jest pusty. Wszystkie sprawy tej tury są załatwione.</p>}
    <p className="przyciski lewo"><button type="button" onClick={() => otworz('dzialania')}>Działania</button><button type="button" onClick={() => otworz('narada')}>Sala narad</button><button type="button" onClick={() => otworz('parlament', 'nowy')}>Napisz projekt ustawy</button><button type="button" onClick={() => otworz('partia')}>Sprawy partii</button></p></>;
}
export function Marszalek({ p, izba, otworz, naSale }: Parl & { izba: 0 | 1; naSale: () => void }) {
  const { v } = uzyjGry();
  const m = v.panstwo.marszalkowie[izba]!;
  const porzadek = v.posiedzenie.filter((x) => x.izba === izba);
  const kolejne = p.druki.filter((d) => d.trwa && d.izba === izba).sort((a, b) => a.tygodni - b.tygodni).slice(0, 6);
  return <><p>{m.osoba ? <>{m.izba.charAt(0).toUpperCase() + m.izba.slice(1)}: <Czlowiek {...m.osoba} />.</> : 'Fotel marszałka jest pusty.'} Zastępcy: {p.izby[izba]!.zastepcy.map((x, i) => <span key={x.id}>{i > 0 && ', '}<Czlowiek {...x} /></span>)}.</p>
    <h3>Porządek obrad</h3>
    {porzadek.length ? <><ul className="zadania">{porzadek.map((x) => <li key={x.klucz} className={x.wazny ? 'pilne' : ''}>{x.wazny && <span aria-label="Ważne">!</span>}{x.tytul} <span className="drobne">{x.komisja ?? 'cała izba'}, {x.faza}</span></li>)}</ul><p className="przyciski lewo"><button type="button" className="glowny" onClick={naSale}>Idź na salę</button></p></> : <p className="drobne">Na tym posiedzeniu izba nad niczym nie głosuje.</p>}
    <h3>W kolejce</h3>
    {kolejne.length ? <ul className="programy">{kolejne.map((d) => <li key={d.id}><b>{d.nazwa}</b><small>druk {d.id} · {ETAP[d.etap]} · {d.tygodni > 0 ? `jeszcze ${ile(d.tygodni, TYGODNIE)}` : 'teraz'}</small></li>)}</ul> : <p className="drobne">Żaden projekt nie czeka w tej izbie.</p>}
    <p className="przyciski lewo"><button type="button" onClick={() => otworz('parlament', 'nowy')}>Złóż projekt ustawy</button><button type="button" onClick={() => otworz('parlament', 'obrady')}>Wszystkie projekty</button><button type="button" onClick={() => otworz('parlament', 'izby')}>Izby i komisje</button></p></>;
}
export function Klub({ p, id, otworz }: Parl & { id: string }) {
  const { v, rob, zajete } = uzyjGry();
  const x = uzyjPartii()(id);
  if (!x) return <p>Ten klub właśnie się rozwiązał. Na drzwiach został jaśniejszy ślad po tabliczce.</p>;
  const sprawy = sprawyKlubu(p, id);
  const izby = p.izby.flatMap((i) => { const k = i.kluby.find((y) => y.partia === id); return k ? [{ ...k, izba: i.m }] : []; });
  return <><p>{izby.map((k) => `${k.izba}: ${ile(k.ile, MANDATY)}${k.grupa ? ` (${k.grupa})` : ''}`).join(', ')}. {izby.flatMap((k) => (k.szef ? [k.szef] : [])).slice(0, 1).map((s) => <span key={s.id}>Klubem kieruje <Czlowiek {...s} />.</span>)}</p>
    <p>Relacje z nami: <b>{x.relacja}</b> <Pasek ile={x.relacja + 100} max={200} znacznik={100} opis={`Relacje: ${x.relacja}`} /></p>
    <h3>O czym warto porozmawiać</h3>
    {sprawy.length ? <ul className="kluby">{sprawy.slice(0, 6).map(({ d, x: s }) => <li key={d.id}><b>{d.nazwa}</b><span className={`glos ${s.glos}`}>{GLOS[s.glos]}{s.umowa ? ' (umowa)' : s.niepewny ? ' (waha się)' : ''}</span>
      <span className="drobne">{s.powody.map((q) => `${q.za ? '+' : '−'} ${q.tekst}`).join(' · ') || 'Brak wyraźnego zdania'}</span>
      {d.rozmowy.includes(id) ? <span className="drobne">O tym już rozmawialiście.</span> : <Kuluary druk={d.id} klub={id} glos={s.glos} nasz={d.moj} zlagodz={d.moj && d.rodzaj === 'program' && d.skala === 1} />}</li>)}</ul> : <p className="drobne">Żaden projekt nie czeka na głos tego klubu.</p>}
    {v.inicjatywy[id] && <><h3>Wasza inicjatywa <Info>Każdy gest zajmuje dzień lidera. Druga strona odpowie zgodnie z relacjami i swoim stylem.</Info></h3><ul className="inicjatywy">{v.inicjatywy[id].map((d) => <li key={d.id}><button type="button" disabled={zajete || d.przeszkoda !== null} onClick={() => void rob('inicjatywa', { id: d.id, partner: id })}>{d.nazwa}</button>{d.przeszkoda && <span className="powod">{d.przeszkoda}</span>}</li>)}</ul></>}
    <p className="przyciski lewo"><button type="button" onClick={() => otworz('partie')}>Partie i umowy</button></p></>;
}
export function Dziennikarze({ otworz }: { otworz: Otworz }) {
  const { v, sl, rob, zajete } = uzyjGry();
  const { relacje, rozmowa } = v.redakcje;
  return <><p>Kamery stoją tu od rana. Możesz też umówić się z naczelnym bez mikrofonów: zajmuje to dzień lidera, najwyżej raz na dwa tygodnie.</p>
    {v.wiadomosci.length > 0 && <><h3>O to dziś pytają</h3><ul className="punkty">{v.wiadomosci.slice(0, 3).map((x, i) => <li key={i}>{x.tekst}</li>)}</ul></>}
    <h3>Redakcje</h3>{rozmowa && <p className="powod">{rozmowa}</p>}
    <ul className="inicjatywy">{[...sl.media].sort((a, b) => b.zasieg - a.zasieg).slice(0, 8).map((m) => <li key={m.id}><button type="button" disabled={zajete || rozmowa !== null} onClick={() => void rob('rozmowaZNaczelnym', { medium: m.id })}>{m.nazwa}</button><span className="drobne">stosunek do nas: {Math.round(relacje[m.id] ?? 0)}</span></li>)}</ul>
    <p className="przyciski lewo"><button type="button" onClick={() => otworz('dzialania')}>Umów wywiad</button><button type="button" onClick={() => otworz('media')}>Biuro prasowe</button></p></>;
}
/** Karty tych samych działań, które są w zwykłym menu. */
export const Karty = ({ id }: { id: readonly string[] }) => { const { v } = uzyjGry(); return <div className="karty-akcji">{id.flatMap((x) => v.akcje.filter((a) => a.id === x)).map((a) => <KartaAkcji key={a.id} a={a} />)}</div>; };
export function Konferencja() {
  const { v } = uzyjGry();
  return <><p>Trzynaście mikrofonów, trzy kamery i hol za plecami. Czekają, o czym będziesz mówić.</p>
    {v.wiadomosci.length > 0 && <><h3>O to dziś zapytają</h3><ul className="punkty">{v.wiadomosci.slice(0, 3).map((x, i) => <li key={i}>{x.tekst}</li>)}</ul></>}
    <Karty id={['temat', 'transmisja_z_sejmu', 'obietnica']} /></>;
}
export function Relacja() {
  return <><p>„Za chwilę wchodzimy na żywo. Trzydzieści sekund, jedno pytanie, proszę nie patrzeć w dół”.</p><Karty id={['wywiad', 'sniadanie_prasowe']} /></>;
}
/** Terminarz sal konferencyjnych na tę turę. Wynika z porządku obrad, a poza posiedzeniami z kalendarza marszałków. */
export const wystepuje = (v: Widok, izba: 0 | 1): boolean => !!v.panstwo.marszalkowie[izba]!.osoba && (v.posiedzenie.some((x) => x.izba === izba && !x.komisja) || tempo(`konferencja/${izba}/${v.tydzien}`) < (izba ? 0.6 : 0.5));
/** Konferencja marszałka: odpowiedzi biorą się z prawdziwego porządku obrad i prognoz. */
export function KonferencjaMarszalka({ p, izba, otworz }: Parl & { izba: 0 | 1 }) {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  const [pytanie, zadaj] = useState<string | null>(null);
  const m = v.panstwo.marszalkowie[izba]!;
  const nazwa = izba ? 'Senat' : 'Sejm';
  if (!wystepuje(v, izba)) return <><p>Mównica jest pusta. {izba ? 'Marszałek Senatu' : 'Marszałek Sejmu'} nie ma dziś konferencji.</p><p className="drobne">Konferencje są zawsze, gdy {nazwa} głosuje, a czasem także między posiedzeniami.{wystepuje(v, izba ? 0 : 1) ? ` Dziś mikrofony stoją ${izba ? 'w Sali Kolumnowej' : 'w holu Senatu'}.` : ''}</p></>;
  const dzis = v.posiedzenie.filter((x) => x.izba === izba && !x.komisja);
  const moje = p.druki.filter((d) => d.trwa && d.izba === izba).sort((a, b) => a.tygodni - b.tygodni);
  const napiety = [...moje].filter((d) => d.prognoza).sort((a, b) => Math.abs(a.prognoza!.za - a.prognoza!.potrzeba) - Math.abs(b.prognoza!.za - b.prognoza!.potrzeba))[0];
  const waha = [...new Set(moje.flatMap((d) => d.stanowiska.filter((s) => s.niepewny && !s.umowa && s.partia !== v.gracz).map((s) => s.partia)))].flatMap((id) => partia(id)?.skrot ?? []);
  const kolejny = moje.find((d) => d.tygodni > 0);
  const pytania: [string, string][] = [
    ['Nad czym dziś głosujecie?', dzis.length ? `„${dzis.length === 1 ? 'Jeden punkt' : `Punktów jest ${dzis.length}`}: ${dzis.slice(0, 4).map((x) => x.tytul).join('; ')}${dzis.length > 4 ? ' i kolejne' : ''}. Proszę o punktualność, także siebie”.` : `„Dziś ${nazwa} nie głosuje. To nie znaczy, że odpoczywa”.`],
    ['Które głosowanie jest najbardziej niepewne?', napiety && Math.abs(napiety.prognoza!.za - napiety.prognoza!.potrzeba) > 0.08 * napiety.prognoza!.potrzeba ? `„Szczerze? Żadne. Najmniejszy zapas ma projekt «${napiety.nazwa}», a i tam nikt nie wstrzymuje oddechu”. Według obliczeń ${napiety.prognoza!.za} osób jest za, a potrzeba ${napiety.prognoza!.potrzeba}.` : napiety ? `„Nie obstawiam, ale przy projekcie «${napiety.nazwa}» liczymy głosy dwa razy”. Według obliczeń ${napiety.prognoza!.za} osób jest za, a potrzeba ${napiety.prognoza!.potrzeba}.` : '„Na razie żadne. Proszę zapytać za trzy tygodnie”.'],
    ['Kto jeszcze się waha?', waha.length ? `„Nazwisk nie podam, kluby mogę”: ${waha.join(', ')}.` : '„Wszyscy mówią, że są zdecydowani. Zobaczymy przy przyciskach”.'],
    ['Co będzie następne?', kolejny ? `„Projekt «${kolejny.nazwa}», za ${ile(kolejny.tygodni, TYGODNIE)}”. Etap: ${ETAP[kolejny.etap]}.` : '„Kalendarz jest pusty, ale znam ten budynek. Do wieczora coś przyjdzie”.'],
  ];
  return <><p>{m.osoba && <Czlowiek {...m.osoba} />} odpowiada na pytania. Możesz stanąć z tyłu i też o coś zapytać.</p>
    <div className="filtry" role="group" aria-label="Zadaj pytanie">{pytania.map(([q]) => <button key={q} type="button" aria-pressed={pytanie === q} onClick={() => zadaj(q)}>{q}</button>)}</div>
    {pytanie && <p aria-live="polite">{pytania.find(([q]) => q === pytanie)?.[1]}</p>}
    <h3>Po konferencji mikrofony jeszcze stoją</h3><Karty id={['temat']} />
    <p className="przyciski lewo"><button type="button" onClick={() => otworz('parlament', 'obrady')}>Projekty w {izba ? 'Senacie' : 'Sejmie'} i komisjach</button></p></>;
}
export function Biblioteka({ p, otworz }: Parl) {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  const gotowe = p.druki.filter((d) => d.etap === 'obowiazuje').sort((a, b) => b.id - a.id);
  const nasze = gotowe.filter((d) => d.kto === v.gracz).length;
  return <><p>Zielone lampy, skrzypiący parkiet i wszystko, co kiedyś uchwalono.</p>
    <h3>Ostatnio weszły w życie</h3>{gotowe.length ? <><ul className="programy">{gotowe.slice(0, 8).map((d) => <li key={d.id}><b><Kropka kolor={partia(d.kto)?.kolor ?? '#888'} />{d.nazwa}</b><small>druk {d.id}</small></li>)}</ul><p className="drobne">{nasze ? `Wasze ustawy na tej półce: ${nasze}.` : 'Waszej ustawy na tej półce jeszcze nie ma.'}</p></> : <p className="drobne">W tej grze żadna nowa ustawa jeszcze nie obowiązuje.</p>}
    <p className="przyciski lewo"><button type="button" onClick={() => otworz('kronika')}>Kronika</button><button type="button" onClick={() => otworz('raporty')}>Raporty i dokumenty</button><button type="button" onClick={() => otworz('parlament', 'nowy')}>Napisz projekt ustawy</button></p></>;
}
/** Plotki są prawdziwe: to ślady planów rywali i kluby, które się wahają. */
export function Bufet({ p, otworz }: Parl) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const waha = [...new Set(v.partie.map((x) => x.id))].filter((x) => x !== v.gracz).flatMap((id) => sprawyKlubu(p, id).filter((y) => y.x.niepewny && !y.x.umowa).slice(0, 1).map((y) => ({ id, ...y }))).slice(0, 4);
  const slady = v.rywale.filter((r) => r.slad && !r.plan && partia(r.partia)).slice(0, 4);
  return <><p>Przy pierogach mówi się więcej niż z mównicy.</p>
    <h3>Kto się waha</h3>{waha.length ? <ul className="punkty">{waha.map(({ id, d }) => <li key={id}><Kropka kolor={partia(id)?.kolor ?? '#888'} /><b>{partia(id)?.skrot}</b> nie wie, co zrobić z projektem „{d.nazwa}”.</li>)}</ul> : <p className="drobne">Wszyscy udają, że od dawna wiedzą, jak zagłosują.</p>}
    <h3>Kto coś knuje</h3>{slady.length ? <ul className="inicjatywy">{slady.map((r) => <li key={r.partia}><span><b>{partia(r.partia)!.lider}</b>: {r.slad}</span><button type="button" disabled={zajete} onClick={() => void rob('rywal', { partia: r.partia, co: 'rozpracuj' })}>Rozpracuj plan</button></li>)}</ul> : <p className="drobne">Cisza. Albo nikt nic nie planuje, albo zamilkli na Twój widok.</p>}
    <p className="przyciski lewo"><button type="button" onClick={() => otworz('rywale')}>Plany rywali</button></p></>;
}
export interface Gosc { id: string; nazwa: string; partia: string }
const SZANSA = { dobra: ['dobrze', 'powinno pójść dobrze'], niepewna: ['', 'może pójść różnie'], slaba: ['zle', 'łatwo o zgrzyt'] } as const;
/** Rozmowa przy obiedzie. Ten sam wybór jest w oknie życiorysu, więc nie trzeba iść do stołówki. */
export function PrzyStole({ ludzie }: { ludzie: readonly Gosc[] }) {
  const { rob, zajete, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const [id, ustaw] = useState(ludzie[0]?.id ?? '');
  const r = uzyjDanych('rozmowca', { id });
  if (!ludzie.length) return <p>Stolik jest pusty. Zostały okruszki i czyjś druk sejmowy.</p>;
  return <>{ludzie.length > 1 && <div className="filtry" role="group" aria-label="Z kim rozmawiasz">{ludzie.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => ustaw(x.id)}><Kropka kolor={partia(x.partia)?.kolor ?? '#888'} />{x.nazwa} <small>{partia(x.partia)?.skrot}</small></button>)}</div>}
    {r === undefined ? <p aria-busy>Odsuwasz krzesło…</p> : r === null ? <p>Tej osoby już tu nie ma.</p> : <>
      <p><button type="button" className="lacze" onClick={() => osoba(id)}>{ludzie.find((x) => x.id === id)?.nazwa}</button>, {r.region}. <b>{r.usposobienie.nazwa}.</b> {r.usposobienie.opis} Słabość: <b>{r.slabosc.nazwa.toLocaleLowerCase('pl')}</b>.</p>
      <p>Stosunek do Ciebie: <b>{r.stosunek}</b> <Pasek ile={r.stosunek + 100} max={200} znacznik={100} opis={`Stosunek: ${r.stosunek}`} /></p>
      {r.przeszkoda ? <p className="powod">{r.przeszkoda}</p> : <p className="drobne">Rozmowy nie zajmują dnia lidera. W tej turze zdążysz jeszcze porozmawiać {r.zostalo === 1 ? 'raz' : `${r.zostalo} razy`}.</p>}
      {([false, true] as const).map((polityczny) => <section key={String(polityczny)}><h3>{polityczny ? 'O polityce' : 'O życiu'} <Info>{polityczny ? 'Udana rozmowa mocniej poprawia stosunki, także między partiami, i daje informacje. Nieudana psuje jedno i drugie.' : 'Mały, ale bezpieczny krok: nawet nieudana pogawędka prawie nic nie psuje.'}</Info></h3>
        <ul className="wybor-miejsc">{r.tematy.filter((t) => t.polityczny === polityczny).map((t) => <li key={t.id}><button type="button" disabled={zajete || r.przeszkoda !== null} onClick={() => void rob('przyStole', { osoba: id, temat: t.id })}><b>{t.nazwa}</b><small>{t.opis}</small><small className={SZANSA[t.szansa][0]}>{SZANSA[t.szansa][1]}</small><small>{t.powody.map((q) => `${q.za ? '+' : '−'} ${q.tekst}`).join(' · ')}</small></button></li>)}</ul></section>)}</>}</>;
}
export function Minister({ resort, otworz }: { resort: string; otworz: Otworz }) {
  const r = uzyjDanych('rzad');
  const x = r?.resorty.find((y) => y.id === resort);
  if (!r) return <p aria-busy>Sekretariat szuka teczki…</p>;
  if (!x) return <p>Tego resortu już nie ma.</p>;
  return <><ul className="resorty"><Resort x={x} r={r} /></ul><p className="przyciski lewo"><button type="button" onClick={() => otworz('rzad', 'programy')}>Programy rządu</button><button type="button" onClick={() => otworz('rzad', 'ministerstwa')}>Wszystkie resorty</button></p></>;
}
export function Sekretariat({ resort }: { resort: string }) {
  const { v, sl } = uzyjGry();
  const problemy = v.spoleczenstwo.problemy.filter((p) => sl.resorty.find((x) => x.id === resort)?.problemy.includes(p.id));
  return <>{problemy.map((p) => { const swoje = sl.programy.filter((x) => x.problem === p.id); const dziala = v.rzad.programy.flatMap((y) => { const d = swoje.find((x) => x.id === y.id); return d ? [{ ...y, d }] : []; }); const mozna = v.rzad.mozliwe.filter((m) => !dziala.some((y) => y.id === m.id)).flatMap((m) => { const d = swoje.find((x) => x.id === m.id); return d ? [d] : []; });
    return <Karta key={p.id} poziom={3} tytul={p.nazwa} dodatek={<span className="drobne">skala problemu {p.poziom} na 100</span>}><p>{p.opis}</p>
      {dziala.length ? <ul className="programy">{dziala.map((y) => <li key={y.id}><b>{y.d.nazwa}</b><Pasek ile={y.postep} opis={`Postęp: ${y.postep}%`} /><small>{y.zaTygodni ? `pierwsze skutki za ${ile(y.zaTygodni, TYGODNIE)}` : `działa w ${y.postep}%`}</small></li>)}</ul> : <p className="drobne">Resort nie prowadzi tu żadnego nowego programu.</p>}
      {mozna.length > 0 && <details><summary>Pomysły w szufladzie ({mozna.length})</summary><ul className="punkty">{mozna.map((d) => <li key={d.id}><b>{d.nazwa}.</b> {d.opis} <span className="drobne">{koszt(d.kosztMld)}</span></li>)}</ul></details>}</Karta>; })}</>;
}
export function Komisja({ p, id, otworz }: Parl & { id: string }) {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  const k = p.izby.flatMap((i) => i.komisje).find((x) => x.id === id);
  const druki = p.druki.filter((d) => d.trwa && d.etap === 'komisja' && d.komisja.nazwa === k?.nazwa);
  return <><p>{k?.partia ? `Przewodniczy ${partia(k.partia)?.nazwa}.` : 'Komisja nie ma przewodniczącego.'} Zasiada tu {ile(k?.sala.length ?? 0, ['osoba', 'osoby', 'osób'])}{k?.sala.some((x) => x.partia === v.gracz) ? ', w tym ktoś z Twojej partii' : ''}.</p>
    <h3>Nad czym pracuje</h3>{druki.length ? <ul className="programy">{druki.map((d) => <li key={d.id}><b><Kropka kolor={partia(d.kto)?.kolor ?? '#888'} />{d.nazwa}</b><small>druk {d.id}, {d.tygodni > 0 ? `jeszcze ${ile(d.tygodni, TYGODNIE)}` : 'głosowanie na tym posiedzeniu'}</small></li>)}</ul> : <p className="drobne">Na stole leży tylko protokół z poprzedniego posiedzenia.</p>}
    <p className="przyciski lewo"><button type="button" onClick={() => otworz('parlament', 'obrady')}>Rozgrywka w komisjach i poprawki</button></p></>;
}
