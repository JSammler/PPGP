import { useState } from 'react';
import { Info, Karta, uzyjGry, Kropka } from '../czesci.tsx';
import type { Widok } from '../../../engine/src/index.ts';
import { RaportSztabu } from './Dzialania.tsx';
import { WspolneListy } from './Sondaze.tsx';
import { PrzegladPrasy, Skrzynka, ZalatwioneSztabu } from './Skrzynka.tsx';
import { DoAmbasady } from './Urzedy.tsx';
import { BanerEpoki } from './Historie.tsx';
import { Odznaka, Scena } from '../Sceny.tsx';
import { PasekKryzysu } from './Kryzys.tsx';
import { KtoRzadzi, NaPosiedzeniu } from '../panstwo.tsx';
import { KtosCzeka } from './Rozmowy.tsx';
import { DziennikDecyzji, Fale, Gabinet, Kafle } from './Biuro.tsx';
import { OdOstatniejTury, WToku } from './Ruch.tsx';
import { CelKwartalu } from './Grafik.tsx';
import { Wklady } from '../wykresy.tsx';
import { dataDluga, dataKrotka, DNI, GLOS, ile, liczba, PRZYCZYNA, PRZYCZYNA_OPIS, setne, TYGODNIE, zeZnakiem } from '../format.ts';

/** Nowy raport roczny i świeże osiągnięcia: małe święta, które łatwo przegapić. */
function Nowosci() {
  const { v, idz } = uzyjGry();
  return <>{v.rok && <button type="button" className="nowy-raport" onClick={() => idz('raporty')}><Scena nazwa="miasto" kolor={v.moja.kolor} /><span><small>Świeżo z drukarni</small><b>Raport za {v.rok} rok jest gotowy</b><em>Podsumowanie roku, Sejmu i partii, do czytania albo zapisania jako PDF</em></span></button>}
    {v.noweOsiagniecia.map((o) => <button key={o.id} type="button" className="nowe-osiagniecie" onClick={() => idz('historie')}><Odznaka nazwa={o.obraz} /><span><small>Osiągnięcie</small><b>{o.nazwa}</b><em>{o.opis}</em></span></button>)}</>;
}
/** Trwająca kampania do urzędu prezydenta, samorządu albo Parlamentu Europejskiego: na samej górze, żeby nie minęła niezauważona. */
function BanerWyborow() {
  const { v, idz } = uzyjGry();
  return <>{v.najblizsze.filter((x) => x.rodzaj !== 'parlament').map((x) => <button key={x.rodzaj} type="button" className="baner-wyborow" onClick={() => idz('wybory')}><b>{x.nazwa}{x.druga ? ', druga tura' : ''}</b><strong>za {ile(x.dni, DNI)}</strong><span>{dataDluga(x.data)}</span><em>Otwórz kampanię</em></button>)}</>;
}
/** Najbliższe zadania i terminy, wyliczone ze stanu partii i kalendarza. */
function Zadania() {
  const { v, idz } = uzyjGry();
  const m = v.moja;
  const w = v.wybory;
  const z: { tekst: string; ekran?: 'dzialania' | 'partia' | 'partie' | 'rzad' | 'samorzad' | 'unia' | 'wybory'; pilne?: boolean }[] = [];
  if (!m.zarejestrowana) z.push(m.rejestracja.tygodniDoDecyzji === null ? { tekst: `Rejestracja partii: ${liczba(m.rejestracja.podpisy)} z ${liczba(m.rejestracja.potrzeba)} podpisów.`, ekran: 'dzialania', pilne: true } : { tekst: `Sąd rozpatruje wniosek o rejestrację, jeszcze ok. ${ile(m.rejestracja.tygodniDoDecyzji, TYGODNIE)}.` });
  if (w.data && v.faza === 'kampania') {
    const gotowe = m.listy.okregi.filter((o) => o.podpisy >= m.listy.potrzeba).length;
    if (!w.komitety.length) {
      z.push({ tekst: `Do ${dataDluga(w.terminKomitetu!)}: zgłoszenie komitetu i wspólnych list.`, ekran: 'wybory' });
      z.push({ tekst: `Do ${dataDluga(w.terminList!)}: podpisy pod listami. Komplet w ${gotowe} z ${m.listy.okregi.length} okręgów.`, ekran: 'partia', pilne: gotowe < m.listy.okregi.length });
    } else if (w.niezarejestrowane.includes(v.gracz)) z.push({ tekst: 'Twoja lista nie została zarejestrowana. Nie wystartujesz w tych wyborach.', pilne: true });
    z.push({ tekst: `${dataDluga(w.data)}: wybory (${ile(w.dni!, DNI)}).` });
  } else if (v.faza === 'przed') z.push({ tekst: `Kadencja trwa do ${dataDluga(v.koniecKadencji)}. Data wyborów będzie znana ok. trzy miesiące wcześniej.` });
  z.push({ tekst: v.samorzad.data ? `${dataDluga(v.samorzad.data)}: wybory samorządowe.` : `Kadencja samorządów trwa do ${dataDluga(v.samorzad.koniec)}.`, ekran: v.samorzad.data ? 'wybory' : 'samorzad' });
  if (!v.samorzad.opieka && v.samorzad.rzadzimy) z.push({ tekst: 'Możesz osobiście pokierować trzema samorządami.', ekran: 'samorzad' });
  z.push({ tekst: `${dataDluga(v.unia.koniec)}: wybory do Parlamentu Europejskiego.${v.unia.wybory ? ' Trwa układanie list.' : ''}`, ekran: v.unia.wybory ? 'wybory' : 'unia', ...(v.unia.wybory ? { pilne: true } : {}) });
  if (v.unia.zalegle && v.rzad.udzial[v.gracz]) z.push({ tekst: `Spóźnione ustawy unijne: ${v.unia.zalegle}. Zwłoka zmniejsza fundusze.`, ekran: 'unia', pilne: true });
  const nasze = v.partie.find((p) => p.id === v.gracz)!.sondaz;
  if (v.faza !== 'po' && !w.komitety.length && nasze < v.prog.komitet + 1 && !v.porozumienia.some((k) => k.czlonkowie.includes(v.gracz))) z.push({ tekst: `Sondaże dają nam ${nasze.toLocaleString('pl-PL')}%, a próg to ${v.prog.komitet}%. Część wyborców boi się zmarnować głos. Wspólna lista rozwiązuje ten problem.`, ekran: 'wybory' });
  if (v.tworzeRzad) z.push({ tekst: 'Tworzysz rząd. Zbierz koalicję.', ekran: 'rzad', pilne: true });
  if (m.kasa < 0) z.push({ tekst: m.bilans.razem > 0 ? 'Kasa jest pusta. Wpłaty powoli spłacają dług, zbiórka przyspieszy to o tygodnie.' : 'Kasa jest pusta. Partia zwalnia ludzi i traci struktury.', ekran: 'partia', pilne: true });
  if (v.rzad.mozliwe.some((x) => x.przeszkoda === null)) z.push({ tekst: 'Rząd może uruchomić nowy program.', ekran: 'rzad' });
  return <Karta tytul="Terminy i zadania"><ul className="zadania">{z.map((x) => <li key={x.tekst} className={x.pilne ? 'pilne' : ''}>{x.pilne && <span aria-label="Pilne">!</span>}{x.ekran ? <button type="button" className="lacze" onClick={() => idz(x.ekran!)}>{x.tekst}</button> : x.tekst}</li>)}</ul></Karta>;
}
const HAMULEC = {
  znajomosc: ['Mało kto nas zna', 'Wywiady, internet, objazdy i konwencja podnoszą rozpoznawalność.', 'dzialania'],
  struktury: ['Brakuje ludzi w terenie', 'Buduj struktury i werbuj członków. Małą partię kosztuje to ułamek pełnej ceny.', 'dzialania'],
  lider: ['Lider nie porywa', 'Pomagają dobre wystąpienia, wywiady, debaty i trening lidera.', 'dzialania'],
  wiarygodnosc: ['Wyborcy nam nie ufają', 'Dotrzymuj obietnic, głosuj zgodnie z programem, unikaj zwrotów.', 'parlament'],
  zaufanie: ['Ciągną się za nami wpadki', 'Zaufanie wraca miesiącami. Przyspiesza je rozliczenie winnych, nowy lider i spokój.', 'sondaze'],
} as const;
const KIERUNEK = {
  szybko: ['▲ W górę', 'Zasługujemy na dużo więcej, niż mamy. Wzrost zajmie miesiące.'],
  powoli: ['▲ Powoli w górę', 'Rośniemy, ale coś nas hamuje.'],
  stoi: ['● Stoimy', 'Przy takim prowadzeniu więcej nie ugramy. Popraw to, co hamuje.'],
  ponad: ['▼ Ponad stan', 'Mamy więcej, niż wynika z naszej pracy. Trudno będzie to utrzymać.'],
} as const;
/** Dokąd zmierza nowa partia przy obecnym prowadzeniu i co poprawić najpierw. */
function CoHamuje() {
  const { v, idz } = uzyjGry();
  const x = v.przeplywy.potencjal;
  if (!x) return null;
  return <Karta tytul="Dokąd zmierzamy" dodatek={<Info>Nowa partia powoli zbliża się do poparcia, na które zasługuje swoim liderem, wiarygodnością, rozpędem, rozpoznawalnością i strukturami. To kierunek, a nie obietnica: przeszkodzić mogą afery, mody i rywale o podobnych poglądach.</Info>}>
    <p className="potencjal"><b>{KIERUNEK[x.kierunek][0]}</b><small>{KIERUNEK[x.kierunek][1]}</small></p>
    {x.hamulce.length ? <ul className="hamulce">{x.hamulce.slice(0, 3).map((h) => { const [n, rada, ekran] = HAMULEC[h.co]; return <li key={h.co}><b>{n}</b><button type="button" className="lacze" onClick={() => idz(ekran)}>{rada}</button><small> Hamuje nas {h.zysk >= 60 ? 'mocno' : h.zysk >= 25 ? 'wyraźnie' : 'trochę'}.</small></li>; })}</ul> : <p className="drobne">Nic Was nie hamuje. Teraz liczą się pomysły i szczęście.</p>}
  </Karta>;
}
function DlaczegoZmiana() {
  const { v } = uzyjGry();
  const x = v.moja.wyjasnienie.filter((y) => y.przyczyna !== 'ukryte' && Math.abs(y.punkty) >= 0.01).slice(0, 7);
  return <Karta tytul="Co ruszyło Twoim poparciem" dodatek={<Info>Szacunek analityków dla ostatniej tury, w punktach procentowych. Pokazuje, skąd wzięła się zmiana, a nie ile dokładnie masz wyborców: tego nie wie nikt.</Info>}>
    {x.length ? <Wklady dane={x.map((y) => ({ nazwa: PRZYCZYNA[y.przyczyna] ?? y.przyczyna, ile: y.punkty, tekst: zeZnakiem(y.punkty, setne), dymek: PRZYCZYNA_OPIS[y.przyczyna] ?? '' }))} /> : <p className="drobne">{v.tydzien ? 'W ostatniej turze prawie nic się nie zmieniło.' : 'Pierwsza analiza pojawi się po pierwszej turze.'}</p>}
  </Karta>;
}
/** Głosowania i podpisy z ostatniego tygodnia, żeby ustawy nie szły bokiem. */
function WParlamencie() {
  const { v, idz } = uzyjGry();
  const t = v.parlamentTydzien;
  return <Karta tytul="W parlamencie od ostatniego posiedzenia" dodatek={<button type="button" className="lacze" onClick={() => idz('parlament')}>Sala obrad</button>}>
    {t.decyzje.map((d) => <p key={d.druk}><b>{{ podpis: '✓ Podpisana', weto: '✕ Weto', trybunal: 'Skarga do Trybunału' }[d.co]}:</b> {d.ustawa} <span className="drobne">({d.nazwa})</span></p>)}
    {t.glosowania.length ? <ul className="glosowania-krotko">{t.glosowania.map((g) => <li key={g.id}><span className={g.przyjete ? 'dobrze' : 'zle'} aria-label={g.przyjete ? 'przyjęte' : 'odrzucone'}>{g.przyjete ? '✓' : '✕'}</span><span>{g.sprawa}<small>{g.komisja ? 'komisja' : g.izba ? 'Senat' : 'Sejm'}{g.my && !g.wybor ? ` · nasz klub: ${GLOS[g.my]}` : ''}</small></span><b>{g.wybor ? g.za : `${g.za} : ${g.przeciw}`}</b></li>)}</ul> : !t.decyzje.length && <p className="drobne">Nie było głosowań. Projekty w toku: {t.wToku}.</p>}
  </Karta>;
}
/** Głosowania unijne: te, które można obejrzeć na żywo, i te z ostatniego tygodnia. */
function WUnii() {
  const { v, idz } = uzyjGry();
  const u = v.unia;
  if (!u.glosowania.length && !u.ostatnie.length) return null;
  return <Karta tytul="W Unii" dodatek={<button type="button" className="lacze" onClick={() => idz('unia')}>Ekran Unii</button>}>
    <ul className="glosowania-krotko">{u.glosowania.map((g) => <li key={`${g.nr}t`}><span aria-hidden>●</span><span>{g.nazwa}<small>{g.gdzie === 'rada' ? 'Rada' : 'Parlament'} głosuje teraz</small></span><button type="button" onClick={() => idz('unia')}>Na żywo</button></li>)}
      {u.ostatnie.map((g) => <li key={`${g.nr}${g.gdzie}`}><span className={g.przyjete ? 'dobrze' : 'zle'} aria-label={g.przyjete ? 'przyjęte' : 'odrzucone'}>{g.przyjete ? '✓' : '✕'}</span><span>{g.nazwa}<small>{g.gdzie === 'rada' ? 'Rada' : 'Parlament'}</small></span><b /></li>)}</ul>
  </Karta>;
}
/** Najbliższa debata i wynik ostatniej. */
function DebataNaPulpicie() {
  const { v, rob, zajete, idz, doSejmu } = uzyjGry();
  const przyszla = [...v.debaty].reverse().find((d) => !d.odbyta && d.uczestnicy.length);
  const ostatnia = v.debaty.find((d) => d.odbyta);
  const ja = przyszla?.uczestnicy.find((u) => u.partia === v.gracz && !u.nieobecny);
  if (!przyszla && !(ostatnia && v.faza === 'kampania')) return null;
  return <Karta tytul="Debaty" dodatek={<button type="button" className="lacze" onClick={() => idz('media')}>Wszystkie</button>}>
    {przyszla && <><p><b>{przyszla.nazwa}</b>, {dataDluga(przyszla.data)}.{ja ? ` Występuje ${ja.nazwa}.` : ''}</p>{ja && <p className="wiersz"><button type="button" disabled={zajete || ja.przygotowanie! >= 3} onClick={() => void rob('probaDebaty')}>Próba przed debatą</button><span className="drobne">Przygotowanie {ja.przygotowanie} z 3. Próba zajmuje dzień lidera.</span></p>}<p className="wiersz"><button type="button" onClick={() => doSejmu('studio')}>Zobacz studio</button></p></>}
    {ostatnia && <ol className="noty">{ostatnia.uczestnicy.filter((u) => u.nota !== null).slice(0, 5).map((u) => <li key={u.partia}><Kropka kolor={partiaKolor(v, u.partia)} />{u.nazwa} <b>{u.nota!.toFixed(1).replace('.', ',')}</b></li>)}</ol>}
  </Karta>;
}
const partiaKolor = (v: Widok, id: string): string => v.partie.find((p) => p.id === id)?.kolor ?? '#888';
/** Gdy na biurku nic już nie leży: pytanie, czy iść do Sejmu. Zwykłe menu wystarcza do całej gry. */
function DoSejmu() {
  const { v, doSejmu, idz } = uzyjGry();
  const [ukryte, ukryj] = useState(false);
  if (v.faza === 'po' || ukryte) return null;
  const n = v.posiedzenie.length;
  const wazne = v.posiedzenie.filter((x) => x.wazny);
  const jako = v.naObrady ? '' : ' Bez mandatów wejdziesz jako gość.';
  return <section className="skrzynka do-sejmu" aria-label="Wyjście do Sejmu"><article><Scena nazwa="izba" kolor={v.moja.kolor} />
    <div><h2>{n ? 'Biurko puste, a w parlamencie głosują' : 'Czy chcesz iść do Sejmu?'}</h2>
      <p>{n ? `Na tym posiedzeniu: ${ile(n, ['głosowanie', 'głosowania', 'głosowań'])}${wazne.length ? `, w tym „${wazne[0]!.tytul}”` : ''}.${jako}` : `Dziś nie ma głosowań, ale w kuluarach stoją posłowie i dziennikarze, a drzwi gabinetów są otwarte.${jako}`}</p>
      <p className="przyciski lewo"><button type="button" className="glowny" onClick={() => doSejmu()}>{n ? 'Przejdź do Sejmu' : 'Tak, idę do Sejmu'}</button>{n > 0 && <button type="button" onClick={() => idz('parlament')}>Wolę listę głosowań</button>}<button type="button" className="cichy" onClick={() => ukryj(true)}>{n ? 'Nie teraz' : 'Nie, zostaję w biurze'}</button></p></div></article></section>;
}
export function Pulpit() {
  const { v, idz, wynik } = uzyjGry();
  const partie = [...v.partie].filter((p) => !p.zbiorcza && p.wycofana === null).sort((a, b) => b.sondaz - a.sondaz);
  const spokojnie = !v.zaczepka && !v.wydarzenia.length && !v.sprawy.length && !v.oferty.length;
  return <><h1 className="ukryte">Biuro</h1><div id="decyzje"><Skrzynka />{spokojnie && !wynik && <DoSejmu />}<KtosCzeka /><DoAmbasady /></div><Gabinet /><Kafle /><BanerEpoki /><Nowosci /><WToku /><Fale /><div className="pulpit">
    <div className="kolumna">
      <BanerWyborow />
      <NaPosiedzeniu />
      <PasekKryzysu />
      <OdOstatniejTury />
      {spokojnie && <Karta tytul={v.faza === 'po' ? 'Wyniki są znane' : 'Nic nie czeka na decyzję'}><p>{v.faza === 'po' ? 'Wyniki znajdziesz w wieczorze wyborczym. Przycisk „Nowa kadencja” przenosi do pierwszego posiedzenia Sejmu.' : 'Sztab pracuje według stałego planu. Możesz zająć się projektami w Sejmie, rozmowami albo przewinąć czas do następnej sprawy.'}</p>{v.faza !== 'po' && <p className="przyciski"><button type="button" onClick={() => idz('parlament')}>Sejm i Senat</button><button type="button" onClick={() => idz('dzialania')}>Działania</button></p>}</Karta>}
      <ZalatwioneSztabu />
      <PrzegladPrasy />
      <DziennikDecyzji />
      <WUnii />
      <RaportSztabu tygodni={1} />
      <WParlamencie />
      <Karta tytul="Ostatnio"><ul className="kronika-krotka">{v.kronika.slice(-6).reverse().map((k, i) => <li key={i}><time>{dataKrotka(k.data)}</time><span>{k.tekst}</span></li>)}</ul></Karta>
    </div>
    <div className="kolumna boczna">
      <Zadania />
      <CelKwartalu />
      <CoHamuje />
      <DlaczegoZmiana />
      <DebataNaPulpicie />
      <KtoRzadzi />
      <Karta tytul="Średnia sondaży" dodatek={<button type="button" className="lacze" onClick={() => idz('sondaze')}>Szczegóły</button>}>
        <table className="tabela-sondazy"><caption className="ukryte">Średnia sondaży i zmiana w cztery tygodnie</caption><tbody>{partie.map((p) => <tr key={p.id} className={p.id === v.gracz ? 'moja' : ''}><th scope="row"><Kropka kolor={p.kolor} />{p.skrot}</th><td><span className="mini"><i style={{ width: `${Math.min(100, p.sondaz * 2.5)}%`, background: p.kolor }} /></span></td><td className="l">{p.sondaz.toFixed(1).replace('.', ',')}%</td><td className="l drobne">{p.zmiana ? zeZnakiem(p.zmiana) : '0'}</td></tr>)}</tbody></table>
        <WspolneListy />
      </Karta>
    </div>
  </div></>;
}
