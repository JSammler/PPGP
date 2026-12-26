import { useState } from 'react';
import type { WidokWyborow } from '../../../engine/src/index.ts';
import { Info, Karta, Kropka, Stan, Tabela, uzyjDanych, uzyjGry, uzyjPartii, Zakladki, type PartiaWidok } from '../czesci.tsx';
import { Referenda } from './Referenda.tsx';
import { Wyscig } from './Wyscig.tsx';
import { Linie, Slupki } from '../wykresy.tsx';
import { dataDluga, dataKrotka, DNI, dziesiate, ile, liczba, MANDATY, procent, setne, TYGODNIE, zl } from '../format.ts';

type Arena = WidokWyborow['areny'][number];
type Kampania = NonNullable<WidokWyborow['kampanie']['glowa']>;
type Rozmowy = Arena['rozmowy'][number];
type RodzajKampanii = Kampania['rodzaj'];
const FORMA = { lista: 'wspólna lista', koalicja: 'koalicja wyborcza' } as const;
const wojewodztwo = (sl: { wojewodztwa: readonly { id: string; nazwa: string }[] }, id: string): string => sl.wojewodztwa.find((x) => x.id === id)?.nazwa ?? id;

// ---------- Kalendarz ----------
function Kalendarz({ w, pokaz }: { w: WidokWyborow; pokaz: (zakladka: string) => void }) {
  return <div className="kalendarz-wyborow">{w.kalendarz.map((x) => <Karta key={x.rodzaj} klasa={x.data ? 'aktywne' : ''} tytul={x.nazwa}>
    {x.data && x.dni! > 0 ? <><p className="wielka-liczba">za {ile(x.dni!, DNI)}</p><p>{dataDluga(x.data)}{x.uwaga ? `, ${x.uwaga}` : ''}</p></> : <><p>Kadencja trwa do {dataDluga(x.koniec)}.</p>{x.uwaga && <p className="drobne">{x.uwaga}</p>}</>}
    {x.data && x.rodzaj !== 'parlament' && w.kampanie[x.rodzaj] && <button type="button" onClick={() => pokaz('kampanie')}>Kampania</button>}
  </Karta>)}</div>;
}

// ---------- Kampanie ----------
function Kandydaci({ w }: { w: WidokWyborow }) {
  const { v, rob, zajete, osoba } = uzyjGry();
  const partia = uzyjPartii();
  const g = w.glowa!;
  const [kto, ustaw] = useState('');
  const naszPodpisy = g.kandydaci.find((k) => k.partia === v.gracz);
  const wybor = kto || g.moj || '';
  return <><Wyscig tylko="glowa" /><Karta tytul={g.druga ? 'Przed drugą turą' : 'Kandydaci'} dodatek={<Info>Zgłoszenie wymaga {liczba(g.potrzeba)} podpisów. Wygrywa osoba, która zdobędzie ponad połowę głosów. Jeśli nikomu się to nie uda, dwie najlepsze spotykają się po dwóch tygodniach w drugiej turze.</Info>}>
    {g.druga && <><p>Druga tura: <b>{dataDluga(g.druga.data)}</b>. W grze: {g.druga.finalisci.map((p) => g.kandydaci.find((k) => k.partia === p)?.nazwa).join(' i ')}.</p>
      {g.druga.finalisci.includes(v.gracz) ? <><p>Wyborcy tych, którzy odpadli, często słuchają swoich partii. Poproś je o poparcie.</p><ul className="bez-numerow">{g.druga.partie.map((p) => <li key={p.id} className="wiersz"><Kropka kolor={partia(p.id)?.kolor ?? '#888'} /><b>{p.skrot}</b><span className="drobne">{procent(p.sondaz)}</span>
        {p.poparcie !== undefined ? <span>{p.poparcie === null ? 'nikogo nie wskazuje' : `wskazuje: ${partia(p.poparcie)?.skrot}`}</span> : p.proszona ? <span className="drobne">już po rozmowie</span> : <><button type="button" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('poparcieGlowy', { partia: p.id, sposob: 'program' })}>Wspólny program</button><button type="button" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('poparcieGlowy', { partia: p.id, sposob: 'obietnica' })}>Obiecać poparcie ich ustaw</button></>}</li>)}</ul></> : <ul className="bez-numerow">{g.druga.partie.filter((p) => p.poparcie !== undefined).map((p) => <li key={p.id}><b>{p.skrot}</b>: {p.poparcie === null ? 'nikogo nie wskazuje' : `wskazuje ${partia(p.poparcie!)?.skrot}`}</li>)}</ul>}</>}
    {!g.druga && <>
      {!g.zamkniete && <><label className="pole">Nasza osoba w wyborach<select value={wybor} disabled={zajete} onChange={(e) => ustaw(e.target.value)}><option value="">Wybierz osobę</option>{g.ludzie.map((o) => <option key={o.id} value={o.id}>{o.nazwa}{o.lider ? ', lider partii' : ''} ({o.wiek} l., charyzma {o.charyzma}, medialność {o.medialnosc})</option>)}</select></label>
        <div className="wiersz"><button type="button" className="glowny" disabled={zajete || !wybor || wybor === g.moj} onClick={() => void rob('kandydatGlowy', { kto: wybor })}>{g.moj ? 'Zmień kandydaturę' : 'Ogłoś kandydaturę'}</button><button type="button" disabled={zajete || !!g.moj} onClick={() => void rob('prawybory')}>Prawybory w partii</button><button type="button" className="cichy" disabled={zajete || (!g.moj && !g.popieramy)} onClick={() => void rob('kandydatGlowy', { kto: null })}>Nie wystawiamy nikogo</button></div>
        {!g.moj && <details><summary>Poprzeć kogoś z innej partii</summary><div className="wiersz">{g.kandydaci.map((k) => <button key={k.partia} type="button" disabled={zajete || g.popieramy === k.partia} onClick={() => void rob('kandydatGlowy', { kto: `partia/${k.partia}` })}>{k.nazwa} ({partia(k.partia)?.skrot})</button>)}</div></details>}</>}
      {g.odpadl && <p className="powod">Zabrakło podpisów. Nasza osoba nie wystartuje.</p>}
      {naszPodpisy && !g.zamkniete && <p>Podpisy: <b>{liczba(naszPodpisy.podpisy)}</b> z {liczba(g.potrzeba)}. <button type="button" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('podpisyGlowy')}>Dzień lidera przy zbiórce</button></p>}
    </>}
    <Tabela tekstowa opis="Kandydaci na urząd prezydenta" glowka={['Osoba', 'Partia', 'Popierają', 'Podpisy']} wiersze={g.kandydaci.map((k) => [<><button key="o" type="button" className="lacze" onClick={() => osoba(k.id)}>{k.nazwa}</button>{k.urzeduje && <small> (urzęduje)</small>}</>, <><Kropka kolor={partia(k.partia)?.kolor ?? '#888'} />{partia(k.partia)?.skrot}</>, k.poparcia.join(', ') || '·', k.odpadl ? '✕ za mało' : g.zamkniete ? '✓ komplet' : liczba(k.podpisy)])} />
  </Karta></>;
}
function PanelKampanii({ k, w }: { k: Kampania; w: WidokWyborow }) {
  const { v, sl, rob, zajete, idz } = uzyjGry();
  const [woj, ustawWoj] = useState(sl.wojewodztwa[0]!.id);
  const { rodzaj } = k;
  const ostatni = k.sondaze.at(-1);
  const linie = ostatni ? ostatni.wyniki.slice(0, 7).map((x) => ({ id: x.id, nazwa: rodzaj === 'glowa' ? x.skrot : x.nazwa, kolor: x.kolor, gruba: x.nasza, punkty: k.sondaze.map((s) => s.wyniki.find((y) => y.id === x.id)?.procent ?? null) })) : [];
  const przelacz = (id: string): void => void rob('regionyKampanii', { rodzaj, regiony: k.regiony.includes(id) ? k.regiony.filter((x) => x !== id) : [...k.regiony, id] });
  const naTurze = rodzaj !== 'glowa' || w.glowa!.moj !== null;
  return <section aria-label={w.kalendarz.find((x) => x.rodzaj === rodzaj)?.nazwa}>
    <header className="naglowek-kampanii"><h2>{w.kalendarz.find((x) => x.rodzaj === rodzaj)?.nazwa}</h2><b>{dataDluga(k.data)}, za {ile(k.dni, DNI)}</b><span>{{ '-1': '▼', 0: '●', 1: '▲' }[String(k.tempo.znak) as '0']} {k.tempo.tekst}</span></header>
    <div className="dwie">
      {rodzaj === 'glowa' && w.glowa && <Kandydaci w={w} />}
      <Karta tytul="Plan kampanii" dodatek={<Info>Hasło działa tym mocniej, im częściej wyborcy mówią o tym problemie i im bardziej Twoja linia i dorobek są w nim wiarygodne. Komputerowe partie wybierają hasła według tych samych zasad.</Info>}>
        {!naTurze && <p className="drobne">Bez własnego kandydata kampania buduje tylko rozpoznawalność partii.</p>}
        <label className="pole">Hasło kampanii<select value={k.temat ?? ''} disabled={zajete} onChange={(e) => void rob('temat', { rodzaj, temat: e.target.value })}><option value="" disabled>Wybierz temat</option>{k.tematy.map((t, i) => <option key={t.id} value={t.id}>{t.nazwa}{i < 3 ? ' (sztab poleca)' : ''}, uwaga wyborców {t.uwaga}</option>)}</select></label>
        <label className="pole">Pieniądze<select value={k.poziom} disabled={zajete} onChange={(e) => void rob(({ glowa: 'kampaniaGlowy', samorzad: 'kampaniaSamorzadowa', unia: 'kampaniaUE' } as const)[rodzaj], { poziom: Number(e.target.value) })}>{k.poziomy.map((x, i) => <option key={x.nazwa} value={i} disabled={i < k.poziom}>{x.nazwa}{x.zl ? ` (${zl(x.zl)})` : ''}</option>)}</select></label>
        <h3>Gdzie stawiamy na siłę ({k.regiony.length} z {k.maksRegionow})</h3>
        <div className="regiony">{sl.wojewodztwa.map((x) => <button key={x.id} type="button" aria-pressed={k.regiony.includes(x.id)} disabled={zajete} onClick={() => przelacz(x.id)}>{x.nazwa}{k.wyjazdy[x.id] ? ` · ${k.wyjazdy[x.id]}×` : ''}</button>)}</div>
        <div className="wiersz"><select aria-label="Województwo na wyjazd" value={woj} onChange={(e) => ustawWoj(e.target.value)}>{sl.wojewodztwa.map((x) => <option key={x.id} value={x.id}>{x.nazwa}</option>)}</select><button type="button" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('wyjazd', { rodzaj, woj })}>Pojedź z liderem (1 dzień)</button></div>
        <p className="wiersz">{rodzaj === 'unia' && <button type="button" className="lacze" onClick={() => idz('unia')}>Znane twarze na czele list</button>}{rodzaj === 'samorzad' && <button type="button" className="lacze" onClick={() => idz('samorzad')}>Kandydaci w miastach i powiatach</button>}</p>
      </Karta>
      <Karta tytul="Sondaże przed tym głosowaniem">{ostatni ? <><Linie serie={linie} x={k.sondaze.map((s) => s.data)} podpisX={dataKrotka} wysokosc={220} opis="Sondaże w tej kampanii" /><Tabela opis="Ostatni sondaż" glowka={['', dataKrotka(ostatni.data)]} wiersze={ostatni.wyniki.map((x) => [<><Kropka kolor={x.kolor} />{x.nazwa}</>, procent(x.procent)])} /></> : <p className="drobne">Pracownie dopiero zaczynają pytać.</p>}</Karta>
      <Karta tytul="Dziennik kampanii">{k.dziennik.length ? <ul className="kronika-krotka">{k.dziennik.slice(0, 12).map((x, i) => <li key={i}><time>{dataKrotka(x.data)}</time><span>{x.tekst}</span></li>)}</ul> : <p className="drobne">Na razie spokój.</p>}
        <h3>Co robią inni</h3><Tabela tekstowa opis="Kampanie rywali" glowka={['Partia', 'Hasło', 'Najwięcej pieniędzy']} wiersze={k.rywale.map((r) => [r.skrot, sl.problemy.find((p) => p.id === r.temat)?.nazwa ?? '·', r.regiony.map((x) => wojewodztwo(sl, x)).join(', ') || 'cały kraj'])} /></Karta>
    </div></section>;
}

// ---------- Wspólne listy ----------
function Suwak({ nazwa, x, zmien, uczciwie }: { nazwa: string; x: number; zmien: (n: number) => void; uczciwie: number }) {
  return <label className="suwak"><span>{nazwa}</span><input type="range" min={0} max={95} value={x} onChange={(e) => zmien(Number(e.target.value))} /><b>{x}%</b><small>według sondaży {uczciwie}%</small></label>;
}
function PanelRozmow({ r }: { r: Rozmowy }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const p = partia(r.partner)!;
  const [x, ustaw] = useState({ udzial: r.uczciwie, jedynki: r.uczciwie, subwencja: r.uczciwie, nazwa: '' });
  const pole = { partner: r.partner, arena: r.arena };
  return <Karta klasa="wydarzenie" tytul={`Rozmowy z ${p.nazwa}: ${FORMA[r.forma]}`} dodatek={<span className="termin">{ile(r.tygodni, TYGODNIE)} · cierpliwość {'●'.repeat(Math.max(0, r.cierpliwosc))}{'○'.repeat(Math.max(0, 4 - r.cierpliwosc))}</span>}>
    <div className="dwie bez-dolu"><div><h3>Ile dostaje {p.skrot}</h3>
      <Suwak nazwa="Miejsca biorące" x={x.udzial} uczciwie={r.uczciwie} zmien={(udzial) => ustaw({ ...x, udzial })} />
      <Suwak nazwa="Pierwsze miejsca" x={x.jedynki} uczciwie={r.uczciwie} zmien={(jedynki) => ustaw({ ...x, jedynki })} />
      <Suwak nazwa="Pieniądze po wyborach" x={x.subwencja} uczciwie={r.uczciwie} zmien={(subwencja) => ustaw({ ...x, subwencja })} />
      {r.forma === 'koalicja' && <label className="pole">Nazwa koalicji<input type="text" maxLength={40} value={x.nazwa} placeholder={`${partia(v.gracz)!.skrot}/${p.skrot}`} onChange={(e) => ustaw({ ...x, nazwa: e.target.value })} /></label>}
      <button type="button" className="glowny" disabled={zajete} onClick={() => void rob('warunki', { ...pole, warunki: x })}>Połóż na stole</button></div>
      <div><h3>Na stole leży</h3>{r.propozycja && <><p>{p.skrot} chce: <b>{r.propozycja.udzial}%</b> miejsc, <b>{r.propozycja.jedynki}%</b> jedynek, <b>{r.propozycja.subwencja}%</b> pieniędzy.</p><div className="wiersz"><button type="button" disabled={zajete} onClick={() => void rob('przyjmijWarunki', { ...pole, nazwa: x.nazwa })}>Zgoda na ich warunki</button><button type="button" className="zly" disabled={zajete} onClick={() => void rob('zakonczRozmowy', pole)}>Wstać od stołu</button></div></>}
        <ol className="historia-rozmow">{r.historia.map((h, i) => <li key={i}><b>{partia(h.kto)?.skrot}:</b> {h.tekst}</li>)}</ol></div></div>
  </Karta>;
}
/** Propozycja innej partii: te same trzy odpowiedzi na Pulpicie i na ekranie wyborów. */
export function KartaOferty({ o }: { o: { od: string; doListy: string[]; arena: string; arenaNazwa: string; forma: 'lista' | 'koalicja'; tygodni: number; warunki: { udzial: number; jedynki: number; subwencja: number }; prog: { komitet: number; koalicja: number } } }) {
  const { rob, zajete, idz } = uzyjGry();
  const partia = uzyjPartii();
  const p = partia(o.od)!;
  const partnerzy = o.doListy.map((id) => partia(id)?.skrot).join(', ');
  const odpowiedz = (co: 'tak' | 'nie' | 'negocjuj'): void => void rob('oferta', { od: o.od, arena: o.arena as Arena['arena'], co }).then((x) => { if (x.ok && co === 'negocjuj') idz('wybory'); });
  return <Karta tytul={partnerzy ? `${p.nazwa} chce dołączyć do naszej listy` : `${p.nazwa} proponuje ${o.forma === 'lista' ? 'wspólną listę' : 'koalicję wyborczą'}`} klasa="wydarzenie" dodatek={<span className="termin">{o.arenaNazwa} · {ile(o.tygodni, TYGODNIE)} na odpowiedź</span>}>
    {partnerzy && <p>Na liście jesteście już z: <b>{partnerzy}</b>. Partnerzy się zgadzają, ale bez Waszego podpisu nikt nie dołączy.</p>}
    <p>{p.nazwa} ma w sondażach {procent(p.sondaz)}. Chce dla siebie {o.warunki.udzial}% miejsc biorących, {o.warunki.jedynki}% pierwszych miejsc i {o.warunki.subwencja}% pieniędzy po wyborach. {o.forma === 'lista' ? `Próg wyniesie ${o.prog.komitet}%.` : `Koalicja zachowuje obie nazwy, a jej próg to ${o.prog.koalicja}%.`}</p>
    <div className="opcje"><button type="button" disabled={zajete} onClick={() => odpowiedz('tak')}><b>Zgadzamy się</b><span>Podpisujemy na tych warunkach.</span></button><button type="button" disabled={zajete} onClick={() => odpowiedz('negocjuj')}><b>Siadamy do rozmów</b><span>Miejsca, jedynki i pieniądze do uzgodnienia.</span></button><button type="button" disabled={zajete} onClick={() => odpowiedz('nie')}><b>Odmawiamy</b><span>Relacje trochę się pogorszą.</span></button></div>
  </Karta>;
}
function Umowa({ k, partia }: { k: NonNullable<Arena['umowa']>; partia: (id: string) => PartiaWidok | undefined }) {
  const p = (x: number): string => `${Math.round(100 * x)}%`;
  return <><h3>{k.nazwa} <small className="drobne">{FORMA[k.forma]}</small></h3><Tabela opis="Podział na wspólnej liście" glowka={['Partia', 'Miejsca', 'Jedynki', 'Pieniądze']} wiersze={k.czlonkowie.map((id) => [<><Kropka kolor={partia(id)?.kolor ?? '#888'} />{partia(id)?.nazwa}{id === k.gospodarz && <small> (zgłasza listę)</small>}</>, p(k.udzialy[id] ?? 0), p(k.jedynki[id] ?? 0), p(k.subwencja[id] ?? 0)])} /></>;
}
function ListyAreny({ a }: { a: Arena }) {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const [wybrana, ustaw] = useState<string | null>(null);
  const [forma, ustawForme] = useState<'lista' | 'koalicja'>('lista');
  const chetni = a.partie.filter((p) => !p.przeszkoda && !a.rozmowy.some((r) => r.partner === p.id));
  const x = a.partie.find((p) => p.id === wybrana) ?? null;
  const zamkniete = a.zostalo !== null && a.zostalo <= 0;
  return <>
    <Karta tytul={`Nasz start: ${a.nazwa}`} dodatek={<span className="drobne">{a.data ? `${dataDluga(a.data)} · ${zamkniete ? 'listy zamknięte' : `na umowę ${ile(a.zostalo!, DNI)}`}` : 'data jeszcze nieznana, umowę można zawrzeć już teraz'}</span>}>
      {a.umowa ? <><Umowa k={a.umowa} partia={partia} />{!zamkniete && <button type="button" className="zly" disabled={zajete} onClick={() => void rob('zerwij', { arena: a.arena })}>Zerwij umowę</button>}</> : <p>Startujemy samodzielnie jako <b>{partia(v.gracz)!.nazwa}</b>. Próg: {a.prog.komitet}% dla partii i wspólnej listy{a.prog.koalicja !== a.prog.komitet ? `, ${a.prog.koalicja}% dla koalicji` : ', tak samo dla koalicji'}.</p>}
      {a.inne.map((k) => <Umowa key={k.gospodarz} k={k} partia={partia} />)}
    </Karta>
    {a.oferty.map((o) => <KartaOferty key={o.od} o={{ ...o, arenaNazwa: a.nazwa, prog: a.prog }} />)}
    {a.rozmowy.map((r) => <PanelRozmow key={r.partner} r={r} />)}
    {!zamkniete && <Karta tytul="Zaproponuj wspólną listę" dodatek={<Info>Wspólna lista: kandydaci wszystkich partii startują z list największej z nich i obowiązuje niższy próg. Koalicja: osobny komitet z własną nazwą. Ocenę po naszej stronie przygotował sztab, partner liczy po swojemu.</Info>}>
      <fieldset className="wybor"><legend className="ukryte">Forma</legend><label><input type="radio" checked={forma === 'lista'} onChange={() => ustawForme('lista')} />Wspólna lista (próg {a.prog.komitet}%)</label><label><input type="radio" checked={forma === 'koalicja'} onChange={() => ustawForme('koalicja')} />Koalicja wyborcza (próg {a.prog.koalicja}%)</label></fieldset>
      <div className="partnerzy">{chetni.map((p) => <button key={p.id} type="button" aria-pressed={wybrana === p.id} onClick={() => ustaw(p.id)}><b><Kropka kolor={partia(p.id)?.kolor ?? '#888'} />{partia(p.id)?.nazwa}</b><span>{procent(p.sondaz)} · {p[forma].wynik > 0.25 ? 'dobry pomysł' : p[forma].wynik > -0.1 ? 'do rozważenia' : 'raczej nie'}</span></button>)}</div>
      {!chetni.length && <p className="drobne">Teraz nie ma z kim rozmawiać.</p>}
      {x && !x.przeszkoda && <div className="rozmowa"><h3>{partia(x.id)?.nazwa}: jak to widzi nasz sztab</h3><ul className="powody">{x[forma].powody.map((q) => <li key={q.tekst} className={q.za ? 'dobrze' : 'zle'}><span aria-hidden>{q.za ? '＋' : '−'}</span> {q.tekst}</li>)}</ul><p className="drobne">Z samych sondaży wynika, że partner powinien dostać ok. {x.uczciwie}% miejsc.</p><button type="button" className="glowny" disabled={zajete || v.moja.dni < 1} onClick={() => void rob('lista', { partner: x.id, forma, arena: a.arena })}>Zaproś do rozmów (1 dzień lidera)</button></div>}
      <details><summary>Z kim się nie da</summary><ul className="bez-numerow">{a.partie.filter((p) => p.przeszkoda).map((p) => <li key={p.id}><b>{partia(p.id)?.skrot}</b>: {p.przeszkoda}</li>)}</ul></details>
    </Karta>}
  </>;
}

// ---------- Archiwum ----------
interface Wpis { id: string; rodzaj: string; tytul: string; data: string; frekwencja: number; prawdziwe: boolean; zwyciezca: string | null; opis: string; listy: { id: string; skrot: string; nazwa: string; kolor: string; procent: number; mandaty: number | null; podzial?: Record<string, number>; nasza?: boolean }[]; dodatkowe: { nazwa: string; ile: [string, number][] }[]; regiony: Record<string, number[]> }
function Archiwum({ w, obejrzyj }: { w: WidokWyborow; obejrzyj: (id: string) => void }) {
  const { v, sl } = uzyjGry();
  const partia = uzyjPartii();
  const [rodzaj, ustawRodzaj] = useState('wszystkie');
  const kolor = (id: string): string => (({ ke: 'ko', sld: 'lewica', wiosna: 'lewica', td: 'pl2050' } as Record<string, string>)[id] ?? id);
  const barwa = (id: string): string => sl.partie.find((p) => p.id === kolor(id))?.kolor ?? '#8a8f98';
  const wpisy: Wpis[] = [
    ...w.archiwum.map((x): Wpis => ({ ...x, prawdziwe: false, listy: x.listy.map((l) => ({ ...l, nasza: l.czlonkowie.includes(v.gracz) })), dodatkowe: x.dodatkowe.map((d) => ({ nazwa: d.nazwa, ile: Object.entries(d.ile).map(([id, n]) => [x.listy.find((l) => l.id === id)?.skrot ?? partia(id)?.skrot ?? id, n]) })) })),
    ...[...sl.historia].reverse().map((x): Wpis => ({ ...x, prawdziwe: true, zwyciezca: null, opis: '', listy: x.listy.map((l) => ({ ...l, kolor: barwa(l.id) })), dodatkowe: x.dodatkowe.map((d) => ({ nazwa: v.izby.jednomandatowe.nazwa, ile: Object.entries(d.ile).map(([id, n]) => [x.listy.find((l) => l.id === id)?.skrot ?? id, n]) })) })),
  ].filter((x) => rodzaj === 'wszystkie' || x.rodzaj === rodzaj);
  const [id, ustaw] = useState<string | null>(null);
  const x = wpisy.find((y) => y.id === id) ?? wpisy[0];
  return <><Zakladki lista={[['wszystkie', 'Wszystkie'], ['parlament', 'Sejm i Senat'], ['glowa', 'Prezydent'], ['samorzad', 'Samorząd'], ['unia', 'Parlament Europejski']]} wybrana={rodzaj} wybierz={ustawRodzaj} />
    <div className="z-boku odwrotnie"><ul className="lista-partii archiwum">{wpisy.map((y) => <li key={y.id}><button type="button" aria-pressed={y === x} onClick={() => ustaw(y.id)}><Kropka kolor={[...y.listy].sort((a, b) => b.procent - a.procent)[0]!.kolor} /><span><b>{y.tytul}</b><small>{dataDluga(y.data)}{y.prawdziwe ? ' · dane PKW' : ' · w tej grze'}</small></span></button></li>)}</ul>
      {x && <Karta tytul={`${x.tytul}, ${dataDluga(x.data)}`} dodatek={<span className="drobne">frekwencja {procent(x.frekwencja)}</span>}>
        {x.opis && <p>{x.opis}</p>}
        <Slupki opis="Wyniki" dane={[...x.listy].sort((a, b) => b.procent - a.procent).filter((l) => l.procent >= 0.3).map((l) => ({ id: l.id, nazwa: l.skrot, kolor: l.kolor, ile: l.procent, mocny: !!l.nasza, tekst: `${setne(l.procent)}%${l.mandaty === null ? '' : ` · ${l.mandaty}`}`, dymek: `${l.nazwa}${l.mandaty === null ? '' : `: ${ile(l.mandaty, MANDATY)}`}` }))} />
        <Tabela opis="Listy i ich skład" glowka={['Lista', '%', ...(x.listy[0]!.mandaty === null ? [] : ['Mandaty', 'Podział mandatów'])]} wiersze={[...x.listy].sort((a, b) => b.procent - a.procent).map((l) => [<><Kropka kolor={l.kolor} />{l.nasza ? <b>{l.nazwa}</b> : l.nazwa}</>, setne(l.procent), ...(l.mandaty === null ? [] : [l.mandaty, l.podzial && Object.keys(l.podzial).length > 1 ? Object.entries(l.podzial).map(([p, n]) => `${partia(p)?.skrot ?? p} ${n}`).join(', ') : '·'])])} />
        {x.dodatkowe.map((d) => <p key={d.nazwa}><b>{d.nazwa}:</b> {d.ile.sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} ${n}`).join(', ')}</p>)}
        {!x.prawdziwe && <button type="button" onClick={() => obejrzyj(x.id)}>Zobacz wieczór wyborczy</button>}
        <details><summary>Wyniki w województwach</summary><Tabela opis="Wyniki w województwach" glowka={['Województwo', ...x.listy.slice(0, 7).map((l) => l.skrot)]} wiersze={Object.entries(x.regiony).map(([woj, g]) => { const s = g.reduce((a, b) => a + b, 0) || 1; return [woj ? wojewodztwo(sl, woj) : 'zagranica', ...x.listy.slice(0, 7).map((_, i) => dziesiate((100 * g[i]!) / s))]; })} /></details>
        {x.prawdziwe && <p className="drobne">Prawdziwe wyniki według PKW. Przy wyborach prezydenckich podajemy partie zamiast nazwisk, bo wszystkie osoby w grze są fikcyjne.</p>}
      </Karta>}</div></>;
}

export function Wybory() {
  const { obejrzyjWieczor } = uzyjGry();
  const w = uzyjDanych('wybory');
  const [zakladka, ustaw] = useState('kampanie');
  const [arena, ustawArene] = useState<string | null>(null);
  if (!w) return <Stan tytul="Wybory" />;
  const kampanie = (['glowa', 'samorzad', 'unia'] as const).flatMap((r: RodzajKampanii) => (w.kampanie[r] ? [w.kampanie[r]!] : [])).sort((a, b) => a.dni - b.dni);
  // Najpierw ta arena, na której coś się dzieje
  const domyslna = w.areny.find((a) => a.oferty.length || a.rozmowy.length) ?? [...w.areny].filter((a) => a.data && (a.zostalo ?? 0) > 0).sort((a, b) => a.zostalo! - b.zostalo!)[0] ?? w.areny[0]!;
  const a = w.areny.find((x) => x.arena === arena) ?? domyslna;
  const rozmowy = w.areny.reduce((n, x) => n + x.oferty.length + x.rozmowy.length, 0);
  return <><h1>Wybory</h1>
    <Kalendarz w={w} pokaz={ustaw} />
    <Zakladki lista={[['kampanie', `Kampanie${kampanie.length ? ` (${kampanie.length})` : ''}`], ['listy', `Wspólne listy${rozmowy ? ` (${rozmowy})` : ''}`], ['referendum', 'Referendum'], ['archiwum', 'Wyniki i historia']]} wybrana={zakladka} wybierz={ustaw} />
    {zakladka === 'kampanie' && (kampanie.length ? kampanie.map((k) => <PanelKampanii key={k.rodzaj} k={k} w={w} />) : <Karta tytul="Żadna z tych kampanii się nie toczy"><p>Kampania prezydencka, samorządowa i europejska otworzy się tutaj, gdy wybory zostaną zarządzone. Kampanię do Sejmu prowadzisz w Działaniach.</p><p>Urząd prezydenta sprawuje {w.urzad.osoba}, kadencja do {dataDluga(w.urzad.do)}.</p></Karta>)}
    {zakladka === 'listy' && <><Zakladki lista={w.areny.map((x) => [x.arena, `${x.nazwa}${x.umowa ? ' ✓' : ''}`] as const)} wybrana={a.arena} wybierz={ustawArene} /><ListyAreny key={a.arena} a={a} /></>}
    {zakladka === 'referendum' && <Referenda />}
    {zakladka === 'archiwum' && <Archiwum w={w} obejrzyj={obejrzyjWieczor} />}
  </>;
}
