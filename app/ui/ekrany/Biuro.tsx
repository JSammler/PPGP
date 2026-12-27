/** Biuro partii: telewizor, tablica, okno i biurko, a pod nimi najważniejsze liczby. */
import { Licznik } from './Ruch.tsx';
import { useEffect, useState, type ReactNode } from 'react';
import { dzialacz, Postac } from '../postac.tsx';
import { Info, Karta, Kropka, naKolorze, uzyjGry, uzyjPartii, type Ekran } from '../czesci.tsx';
import type { Widok, ZmianaSladu } from '../../../engine/src/index.ts';
import { dataKrotka, DNI, dziesiate, ile, liczba, setne, TYGODNIE, zeZnakiem, zl } from '../format.ts';

const TON = { 1: ['▲', 'przychylnie', 'dobrze'], 0: ['●', 'neutralnie', ''], [-1]: ['▼', 'krytycznie', 'zle'] } as const;
const wJednostce = (z: ZmianaSladu): string => (z.jedn === 'zł' ? zeZnakiem(z.ile, zl) : `${zeZnakiem(z.ile, z.jedn === 'pkt' && Math.abs(z.ile) < 1 ? setne : dziesiate)}${z.jedn ? ` ${z.jedn}` : ''}`);
/** Policzone skutki decyzji: co było przed nią, a co jest po niej. */
export function Zmiany({ lista, puste }: { lista: readonly ZmianaSladu[]; puste?: string }) {
  if (!lista.length) return puste ? <p className="drobne">{puste}</p> : null;
  return <ul className="zmiany" aria-label="Co się zmieniło">{lista.map((z) => <li key={z.co} className={z.dobrze > 0 ? 'plus' : z.dobrze < 0 ? 'minus' : ''}><span>{z.co}</span> <b>{wJednostce(z)}</b></li>)}</ul>;
}

interface Program { klucz: string; pasek: string; tytul: string; komentarz?: string; ton: -1 | 0 | 1; partia?: string }
/** Co leci na danym kanale: prawdziwe zdarzenia tygodnia w ujęciu redakcji, potem jej własne tytuły. */
function ramowka(v: Widok, medium: string): Program[] {
  const serwis = v.wiadomosci.flatMap((x, i) => x.ujecia.filter((u) => u.medium === medium).map((u) => ({ klucz: `s${i}`, pasek: u.pasek, tytul: x.tekst, komentarz: u.komentarz, ton: u.ton, ...(x.partia ? { partia: x.partia } : {}) })));
  return [...serwis, ...v.media.naglowki.filter((n) => n.medium === medium).map((n, i) => ({ klucz: `n${i}`, pasek: 'W tym wydaniu', tytul: n.tekst, ton: n.ton, ...(n.partia ? { partia: n.partia } : {}) }))];
}
const STUDIO = ['#1f4e79', '#7a2433', '#1f6b5c', '#5b3a86', '#8a5a12', '#2f5d8a', '#46602a', '#833c6b'];
function Telewizor({ stary }: { stary: boolean }) {
  const { v, sl, idz } = uzyjGry();
  const partia = uzyjPartii();
  const [kanal, ustawKanal] = useState(() => { const o = v.wiadomosci.findIndex((x) => x.partia === v.gracz); const m = o >= 0 ? v.wiadomosci[o]!.ujecia[0]?.medium : undefined; return Math.max(0, sl.media.findIndex((x) => x.id === m)); });
  const [n, ustawN] = useState(0);
  const [stop, ustawStop] = useState(false);
  const m = sl.media[kanal]!;
  const lista = ramowka(v, m.id);
  useEffect(() => {
    if (stop || document.documentElement.dataset['ruch'] === 'false' || lista.length < 2) return;
    const t = setInterval(() => ustawN((x) => x + 1), 7000);
    return () => clearInterval(t);
  }, [stop, lista.length, kanal]);
  const zmien = (o: number): void => { ustawKanal((k) => (k + o + sl.media.length) % sl.media.length); ustawN(0); };
  const p = lista[n % Math.max(1, lista.length)];
  const kto = p?.partia ? partia(p.partia) : undefined;
  const stosunek = v.redakcje.relacje[m.id] ?? 0;
  const pasek = [...v.wiadomosci.map((x) => x.tekst), ...v.kronika.slice(-3).map((k) => k.tekst)].slice(0, 8);
  return <section className={`telewizor ${stary ? 'stary' : ''}`} aria-label="Telewizor" onMouseEnter={() => ustawStop(true)} onMouseLeave={() => ustawStop(false)} onFocus={() => ustawStop(true)} onBlur={() => ustawStop(false)}>
    <div className="ekran-tv" style={{ ['--studio' as string]: STUDIO[kanal % STUDIO.length] }}>
      <div className="studio" key={m.id}><Postac o={dzialacz(kanal, `prezenter-${v.ziarno}`)} kolor={STUDIO[(kanal + 3) % STUDIO.length]!} klasa="prezenter" /><span className="logo-stacji">{m.nazwa}</span>{kto && <span className="plansza" style={{ background: kto.kolor, color: naKolorze(kto.kolor) }}>{kto.skrot}</span>}<span className="na-zywo">● {dataKrotka(v.data)}</span></div>
      {p ? <div className="belka" key={`${m.id}${p.klucz}`}><em>{p.pasek}</em><p>{p.tytul}</p>{(p.komentarz || kto) && <small>{kto && <span className={TON[p.ton][2]}>{TON[p.ton][0]} {TON[p.ton][1]}</span>} {p.komentarz}</small>}</div> : <div className="belka"><em>Przerwa</em><p>Zaraz wracamy. Po reklamie proszku.</p></div>}
      <div className="tasma" aria-hidden><span>{pasek.join('   •   ')}</span></div>
    </div>
    <div className="pilot"><button type="button" onClick={() => zmien(-1)} aria-label="Poprzedni kanał">◀</button><label className="ukryte" htmlFor="kanal">Kanał</label><select id="kanal" value={kanal} onChange={(e) => { ustawKanal(Number(e.target.value)); ustawN(0); }}>{sl.media.map((x, i) => <option key={x.id} value={i}>{i + 1}. {x.nazwa}</option>)}</select><button type="button" onClick={() => zmien(1)} aria-label="Następny kanał">▶</button>
      <button type="button" onClick={() => ustawN((x) => x + 1)} disabled={lista.length < 2}>Dalej <span className="drobne">{lista.length ? (n % lista.length) + 1 : 0}/{lista.length}</span></button>
      <button type="button" className="lacze" onClick={() => idz('media')}>Stosunek do nas: {zeZnakiem(stosunek, liczba)}</button></div>
  </section>;
}
/** Iskra: ostatnie pół roku sondaży. Dokładny odczyt daje dymek i ekran Sondaże. */
export function Iskra({ punkty, opis, kolor = 'var(--moj)' }: { punkty: readonly number[]; opis: string; kolor?: string }) {
  if (punkty.length < 2) return null;
  const [a, b] = [Math.min(...punkty), Math.max(...punkty)];
  const y = (p: number): number => 30 - (26 * (p - a)) / Math.max(0.5, b - a);
  const x = (i: number): number => 3 + (i * 134) / (punkty.length - 1);
  return <svg className="iskra" viewBox="0 0 144 36" role="img" aria-label={opis}><title>{opis}</title><path d={`M3 34 ${punkty.map((p, i) => `L${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join(' ')} L137 34z`} fill={kolor} opacity=".14" /><path d={punkty.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join(' ')} fill="none" stroke={kolor} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x(punkty.length - 1)} cy={y(punkty.at(-1)!)} r="4" fill={kolor} className="obrys" /></svg>;
}
/** Wskaźnik od -100 do 100 z zerem pośrodku. */
export const Wahadlo = ({ ile: x, opis }: { ile: number; opis: string }) => <span className="wahadlo" role="img" aria-label={opis} title={opis}><i className={x < 0 ? 'minus' : 'plus'} style={{ width: `${Math.min(50, Math.abs(x) / 2)}%`, ...(x < 0 ? { right: '50%' } : { left: '50%' }) }} /></span>;
const slowoRozpedu = (x: number): string => (x >= 45 ? 'porywa tłumy' : x >= 20 ? 'na fali' : x >= 6 ? 'lekko w górę' : x > -6 ? 'bez zmian' : x > -20 ? 'lekko w dół' : x > -45 ? 'zła passa' : 'w odwrocie');

function Kafel({ nazwa, wartosc, pod, ekran, klasa = '', children, info }: { nazwa: string; wartosc: ReactNode; pod: ReactNode; ekran: Ekran; klasa?: string; children?: ReactNode; info: string }) {
  const { idz } = uzyjGry();
  return <div className={`kafel ${klasa}`}><span className="nazwa-kafla">{nazwa} <Info nazwa={`Co to znaczy: ${nazwa}`}>{info}</Info></span><button type="button" onClick={() => idz(ekran)} aria-label={`${nazwa}: otwórz szczegóły`}><b>{wartosc}</b>{children}<small>{pod}</small></button></div>;
}
export function Kafle() {
  const { v } = uzyjGry();
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const m = v.moja;
  const pol = v.historia.slice(-26).flatMap((h) => { const x = h.sondaze[v.gracz]; return x === undefined ? [] : [100 * x]; });
  const r = v.rozped.partie[v.gracz]?.impet ?? 0;
  const zuzycie = v.przeplywy.zuzycie[v.gracz] ?? 0;
  const starczy = m.bilans.razem < 0 ? Math.floor(m.kasa / -m.bilans.razem) : null;
  const rzadzimy = v.rzad.udzial[v.gracz];
  const bylo = pol.length > 4 ? pol.at(-5)! : null;
  const wskaznik = (x: number): string => (x >= 55 ? 'powyżej obojętnej' : x <= 45 ? 'poniżej obojętnej' : 'obojętna');
  return <div className="kafle">
    <Kafel nazwa="Poparcie" klasa="k-moj" ekran="sondaze" wartosc={<Licznik ile={ja.sondaz} pisz={(x) => `${dziesiate(x)}%`} />} pod={bylo === null ? 'średnia sondaży' : `${zeZnakiem(ja.sondaz - bylo)} pkt w 4 tygodnie`} info="Średnia sondaży. Linia pokazuje ostatnie pół roku."><Iskra punkty={pol} opis={pol.length ? `Ostatnie pół roku: od ${dziesiate(Math.min(...pol))}% do ${dziesiate(Math.max(...pol))}%` : ''} /></Kafel>
    <Kafel nazwa="Rozpęd" klasa={r >= 6 ? 'k-dobry' : r <= -6 ? 'k-zly' : ''} ekran="media" wartosc={<Licznik ile={r} pisz={(x) => zeZnakiem(Math.round(x), liczba)} />} pod={slowoRozpedu(r)} info="Czy o partii mówi się lepiej, czy gorzej niż o innych, od -100 do 100. Rośnie po udanych wystąpieniach, wygranych głosowaniach i dobrych decyzjach. Ciągnie za sobą poparcie, a z czasem gaśnie."><Wahadlo ile={r} opis={`Rozpęd ${r} w skali od -100 do 100`} /></Kafel>
    <Kafel nazwa="Kasa" klasa={m.kasa < 0 || (starczy !== null && starczy < 12) ? 'k-zly' : 'k-zloty'} ekran="partia" wartosc={<Licznik ile={m.kasa} pisz={(x) => zl(Math.round(x))} />} pod={starczy === null ? `${m.kasa < 0 ? 'spłacamy dług: ' : ''}${zeZnakiem(m.bilans.razem, zl)} na tydzień` : m.kasa < 0 ? `dług rośnie (${zeZnakiem(m.bilans.razem, zl)} tyg.)` : `starczy na ${ile(starczy, TYGODNIE)} (${zeZnakiem(m.bilans.razem, zl)} tyg.)`} info="Pieniądze partii i stały bilans tygodnia, bez wydatków na działania." />
    <Kafel nazwa="Lider" ekran="partia" klasa={m.ocenaLidera <= 40 ? 'k-zly' : ''} wartosc={m.ocenaLidera} pod={wskaznik(m.ocenaLidera)} info="Ocena lidera w skali 0-100. 50 to ocena obojętna."><Wahadlo ile={2 * (m.ocenaLidera - 50)} opis={`Ocena lidera ${m.ocenaLidera} ze 100`} /></Kafel>
    <Kafel nazwa="Wiarygodność" ekran="partia" klasa={m.wiarygodnosc <= 40 ? 'k-zly' : ''} wartosc={m.wiarygodnosc} pod={wskaznik(m.wiarygodnosc)} info="Czy wyborcy wierzą partii, w skali 0-100. 50 to ocena obojętna."><Wahadlo ile={2 * (m.wiarygodnosc - 50)} opis={`Wiarygodność ${m.wiarygodnosc} ze 100`} /></Kafel>
    <Kafel nazwa="Niezdecydowani" ekran="sondaze" klasa={v.przeplywy.odplyw[v.gracz] ? 'k-zly' : ''} wartosc={`${dziesiate(v.przeplywy.niezdecydowani)}%`} pod={v.przeplywy.odplyw[v.gracz] ? 'kryzys zaufania: odchodzą też nasi' : `nasze zużyte zaufanie: ${zuzycie} ze 100`} info={`Ilu pytanych nie wie, na kogo zagłosuje. Zużyte zaufanie rośnie po aferach, wpadkach i słabych rządach. Od ${v.przeplywy.prog} zaczyna się kryzys: wyborcy odchodzą co tydzień, dopóki zużycie nie spadnie poniżej ${v.przeplywy.koniecKryzysu}.`} />
    <Kafel nazwa="Rząd" ekran="rzad" wartosc={rzadzimy === undefined ? 'Opozycja' : 'Rządzimy'} pod={`ocena rządu ${liczba(v.rzad.ocena)} ze 100`} info="Czy partia jest w rządzie i jak wyborcy oceniają rząd. 50 to ocena obojętna." />
  </div>;
}
const FAZA = { zaplon: 'dopiero się zaczyna', szczyt: 'jest na szczycie', opad: 'już opada' } as const;
/** Trwające wybicia partii i mody na idee: kto dziś zyskuje, a kto traci. */
export function Fale() {
  const { v } = uzyjGry();
  const partia = uzyjPartii();
  const chor = (l: readonly string[]): ReactNode => l.slice(0, 5).map((id) => { const p = partia(id); return p && <span key={id} className="pigulka"><Kropka kolor={p.kolor} />{p.skrot}</span>; });
  if (!v.rozped.boomy.length) return null;
  return <div className="fale">{v.rozped.boomy.map((b) => { const p = b.partia ? partia(b.partia) : undefined; return <article key={b.klucz} className={b.rodzaj === 'partia' ? (b.znak > 0 ? 'w-gore' : 'w-dol') : 'idea'} style={p ? { ['--fala' as string]: p.kolor } : {}}><b>{b.tytul}</b><span>{FAZA[b.faza]}, trwa {ile(v.tydzien - b.od + 1, TYGODNIE)}{p ? `. Na początku ${dziesiate(b.zPoparcia)}%, teraz ${dziesiate(p.sondaz)}%` : ''}</span>{b.zyskuja.length > 0 && <span>Zyskują: {chor(b.zyskuja)}</span>}{b.traca.length > 0 && <span>Tracą: {chor(b.traca)}</span>}</article>; })}</div>;
}
/** Dziennik decyzji: co zrobił gracz i co się od tego zmieniło. */
export function DziennikDecyzji({ ilu = 6 }: { ilu?: number }) {
  const { v } = uzyjGry();
  const [wszystkie, ustaw] = useState(false);
  const teraz = v.partie.find((p) => p.id === v.gracz)!.sondaz;
  const l = v.slady.slice(0, wszystkie ? 25 : ilu);
  return <Karta tytul="Twoje decyzje i co zmieniły" dodatek={<Info>Zmiany liczymy od razu: stan tuż przed decyzją i tuż po niej. Kolumna po prawej pokazuje sondaż z dnia decyzji i dzisiejszy, a na nie wpływa też wszystko inne.</Info>}>
    {l.length ? <ul className="dziennik">{l.map((s, i) => <li key={`${s.tydzien}/${i}`}><time>{dataKrotka(s.data)}</time><div><b>{s.co}</b><p>{s.opis}</p><Zmiany lista={s.zmiany} puste="Skutki przyjdą później albo zależą od innych." /></div><span className="drobne" title="Sondaż w dniu decyzji i dziś">{dziesiate(s.sondaz)}% → {dziesiate(teraz)}%</span></li>)}</ul> : <p className="drobne">Tu zobaczysz każdą swoją decyzję i policzone skutki.</p>}
    {v.slady.length > ilu && <button type="button" className="lacze" onClick={() => ustaw(!wszystkie)}>{wszystkie ? 'Pokaż mniej' : 'Pokaż starsze'}</button>}
  </Karta>;
}
/** Widok za oknem zależy od pory roku. */
function Okno({ miesiac }: { miesiac: number }) {
  const pora = miesiac === 12 || miesiac <= 2 ? 'zima' : miesiac <= 5 ? 'wiosna' : miesiac <= 8 ? 'lato' : 'jesien';
  const [niebo, ziemia, drzewo] = { zima: ['#b9cbd9', '#eef3f6', '#8a8f94'], wiosna: ['#a9d4ee', '#8dbb6a', '#7fb35c'], lato: ['#7ec3ee', '#5f9c4c', '#3f7d3a'], jesien: ['#c9cfd0', '#b48a4c', '#c8702a'] }[pora]!;
  return <svg viewBox="0 0 200 170" className="okno-biura" role="img" aria-label={`Za oknem ${{ zima: 'zima', wiosna: 'wiosna', lato: 'lato', jesien: 'jesień' }[pora]}`}>
    <rect width="200" height="170" fill={niebo} />{pora !== 'zima' && <circle cx="158" cy="34" r="15" fill="#ffe08a" />}
    <g fill="#5d6b78"><path d="M0 170V92h26V76h22v94z" /><path d="M118 170V84h40v86z" opacity=".85" /><path d="M62 170V58h10V42h6V30h5V12h3v18h5v12h6v16h10v112z" fill="#6d7886" /></g>
    <g fill="#f5dc93" opacity=".8">{[[8, 104], [32, 88], [8, 122], [68, 72], [84, 72], [68, 92], [84, 110], [126, 98], [142, 98], [142, 118]].map(([x, y]) => <rect key={`${x}/${y}`} x={x} y={y} width="6" height="9" />)}</g>
    <path d="M0 170v-22q60-12 110-3t90-4v29z" fill={ziemia} /><circle cx="168" cy="122" r="20" fill={drzewo} /><path d="M165 130h6v26h-6z" fill="#5d4632" />
    {pora === 'zima' && [18, 52, 80, 112, 134, 176, 190].map((x, i) => <circle key={x} cx={x} cy={20 + ((i * 37) % 90)} r="2.500" fill="#fff" />)}
    <path d="M0 0h200v170H0zM8 8v154h184V8zM96 8v154h8V8zM8 74h184v7H8z" fill="#e9e2d2" fillRule="evenodd" stroke="#b7ab92" />
  </svg>;
}
/** Scena biura. Każdy przedmiot jest przyciskiem do miejsca, które przedstawia. */
export function Gabinet() {
  const { v, idz } = uzyjGry();
  const wszystkie = [...v.partie].filter((p) => !p.zbiorcza && p.wycofana === null).sort((a, b) => b.sondaz - a.sondaz);
  // Siedem miejsc na tablicy, w tym zawsze jedno dla nas
  const partie = wszystkie.filter((p, i) => i < (wszystkie.findIndex((q) => q.id === v.gracz) < 7 ? 7 : 6) || p.id === v.gracz);
  const maks = Math.max(...partie.map((p) => p.sondaz), 1);
  const decyzje = v.wydarzenia.length + v.sprawy.length;
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const male = ja.sondaz < 5;
  const doDecyzji = (id: string) => (): void => document.getElementById(id)?.scrollIntoView({ behavior: document.documentElement.dataset['ruch'] === 'false' ? 'auto' : 'smooth', block: 'start' });
  const termin = v.najblizsze[0];
  return <section className={`gabinet ${male ? 'male' : ''}`} aria-label="Biuro partii">
    <button type="button" className="korek" onClick={() => idz('sondaze')}><b>Sondaże</b>{partie.map((p) => <span key={p.id} className={p.id === v.gracz ? 'moja' : ''}><i>{p.skrot}</i><u style={{ width: `${(62 * p.sondaz) / maks}%`, background: p.kolor }} /><em>{dziesiate(p.sondaz)}</em></span>)}</button>
    <Telewizor stary={male} />
    <div className="przy-oknie"><Okno miesiac={Number(v.data.slice(5, 7))} /><button type="button" className="kartka" onClick={() => idz('wybory')}><b>{new Date(`${v.data}T00:00:00Z`).getUTCDate()}</b><span>{new Date(`${v.data}T00:00:00Z`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(/^\d+\s*/, '')}</span>{termin && <small>{termin.nazwa}: za {ile(termin.dni, DNI)}</small>}</button></div>
    <div className="biurko">
      <button type="button" className={`teczka ${decyzje ? 'czeka' : ''}`} onClick={doDecyzji('decyzje')}><span aria-hidden>🗂️</span><b>Dokumenty</b><small>{decyzje ? `${decyzje} do decyzji` : 'nic nie czeka'}</small></button>
      <button type="button" className={`telefon ${v.oferty.length ? 'czeka' : ''}`} onClick={() => (v.oferty.length ? doDecyzji('decyzje')() : idz('partie'))}><span aria-hidden>☎️</span><b>Telefon</b><small>{v.oferty.length ? `oferty: ${v.oferty.length}` : 'zadzwoń do innej partii'}</small></button>
      <button type="button" onClick={() => idz('dzialania')}><span aria-hidden>📋</span><b>Plan działań</b><small>lider: {ile(Math.max(0, v.moja.dni), DNI)}, sztab: {Math.max(0, v.moja.sztab)}</small></button>
      <button type="button" onClick={() => idz('parlament')}><span aria-hidden>🏛️</span><b>Sejm</b><small>{v.posiedzenie.length ? `w porządku: ${ile(v.posiedzenie.length, ['głosowanie', 'głosowania', 'głosowań'])}` : `projekty w toku: ${v.parlamentTydzien.wToku}`}</small></button>
      <button type="button" onClick={() => idz('media')}><span aria-hidden>🎙️</span><b>Dziennikarze</b><small>rzecznik: {({ otwarta: 'otwarte drzwi', bojowa: 'ostro i pierwsi', ostrozna: 'mało i na temat' })[v.redakcje.rzecznik.linia]}</small></button>
    </div>
  </section>;
}
