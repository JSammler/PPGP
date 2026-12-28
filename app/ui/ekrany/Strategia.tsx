/** Strategia: bastion, wyborcy na celowniku, własny kanał, wspólne koło i nowy szyld. */
import { useState } from 'react';
import { Info, Karta, Kropka, Pasek, uzyjGry, uzyjPartii, Znak } from '../czesci.tsx';
import { Scena } from '../Sceny.tsx';
import { Mapa, odcien } from '../Mapa.tsx';
import { dataDluga, dziesiate, ile, liczba, MANDATY, TYGODNIE, zl } from '../format.ts';

export function Strategia() {
  return <><h1>Strategia</h1><p className="wstep">Decyzje na lata, które działają same co tydzień. Każda ma cenę i każdą można odwołać.</p><div className="dwie"><Celownik /><Bastion /><Kanal /><Kolo /><Szyld /></div></>;
}
function Celownik() {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const x = v.strategia;
  return <Karta tytul="Wyborcy na celowniku" dodatek={<Info>Przekaz pisany pod wyborców jednej partii. Najłatwiej przejąć ludzi podobnych do Twoich i niezadowolonych ze swojej partii. W tym czasie trochę słabiej docierasz do pozostałych, a zaatakowana partia Ci to zapamięta.</Info>}>
    {x.celownik && <p>Od {ile(v.tydzien - x.celownik.od, TYGODNIE)} polujemy na wyborców partii <b>{partia(x.celownik.partia)?.nazwa}</b>. Bilans przepływów: <b>{dziesiate(x.celownik.zabrane)} pkt</b>. <button type="button" className="lacze" disabled={zajete} onClick={() => void rob('celownik', { partia: null })}>Zakończ</button></p>}
    <ul className="cele">{[...x.cele].sort((a, b) => b.podobni * Math.sqrt(b.sondaz) - a.podobni * Math.sqrt(a.sondaz)).map((c) => { const p = partia(c.id); return p && <li key={c.id}><Kropka kolor={p.kolor} /><span>{p.nazwa}<small>{dziesiate(c.sondaz)}% w sondażach</small></span><span className="z-paskiem"><Pasek ile={c.podobni} opis={`Podobieństwo: ${c.podobni} na 100`} /><small>podobieństwo {c.podobni}</small></span><button type="button" aria-pressed={x.celownik?.partia === c.id} disabled={zajete || x.celownik?.partia === c.id} onClick={() => void rob('celownik', { partia: c.id })}>{x.celownik?.partia === c.id ? 'Na celowniku' : 'Celuj'}</button></li>; })}</ul></Karta>;
}
function Bastion() {
  const { v, sl, rob, zajete } = uzyjGry();
  const x = v.strategia;
  const [woj, ustaw] = useState<string | null>(x.bastion?.woj ?? null);
  const w = x.regiony.find((r) => r.id === woj);
  return <Karta tytul="Bastion" dodatek={<Info>Jedno województwo, w którym partia jest naprawdę u siebie. Struktury i poparcie rosną tam szybciej, a reszta kraju dostaje mniej uwagi. Dla małej partii to najtańsza droga do pierwszych mandatów.</Info>}>
    <div className="bastion"><Mapa mala nazwa="Wybór województwa. Ta sama lista jest obok mapy." jednostki={sl.jednostki} kolor={(i) => (sl.jednostki[i]!.woj === (woj ?? x.bastion?.woj) ? 'var(--moj)' : odcien((x.regiony.find((r) => r.id === sl.jednostki[i]!.woj)?.struktury ?? 0) / 100))} opis={(i) => { const r = x.regiony.find((q) => q.id === sl.jednostki[i]!.woj)!; return { tytul: r.nazwa, wiersze: [['struktury', String(r.struktury)]] }; }} wybierz={(id) => ustaw(sl.jednostki.find((j) => j.id === id)!.woj)} />
      <div>{x.bastion ? <><p>Nasz bastion: <b>{x.bastion.nazwa}</b>.</p><p><Pasek ile={x.bastion.sila} opis={`Siła bastionu: ${x.bastion.sila} na 100`} /> <small>siła {x.bastion.sila}</small></p></> : <p>Partia nie ma jeszcze bastionu.</p>}
        <label className="pole">Województwo<select value={woj ?? ''} onChange={(e) => ustaw(e.target.value || null)}><option value="">Wybierz…</option>{x.regiony.map((r) => <option key={r.id} value={r.id}>{r.nazwa} (struktury {r.struktury})</option>)}</select></label>
        <p className="przyciski lewo"><button type="button" className="glowny" disabled={zajete || !w || x.bastion?.woj === woj} onClick={() => void rob('bastion', { woj })}>Załóż bastion ({zl(x.kosztBastionu)})</button>{x.bastion && <button type="button" disabled={zajete} onClick={() => void rob('bastion', { woj: null })}>Zlikwiduj</button>}</p></div></div></Karta>;
}
function Kanal() {
  const { v, rob, zajete } = uzyjGry();
  const k = v.strategia.kanal;
  const m = Math.max(1, ...k.historia);
  return <Karta tytul="Własny kanał partii" dodatek={<Info>Program w internecie nagrywany w biurze. Buduje widownię, która słyszy partię bez pośredników. Im ostrzejszy ton, tym większy zasięg i większe ryzyko, że ktoś wytnie jedno zdanie.</Info>}>
    <Scena nazwa="studio" kolor={v.moja.kolor} klasa="niska" ludzie={k.poziom ? [{ nazwa: v.partie.find((p) => p.id === v.gracz)!.lider, plec: v.moja.lider.plec, wiek: v.moja.lider.wiek, kolor: v.moja.kolor }] : []} />
    <div className="wybory-kart" role="group" aria-label="Rozmach">{k.poziomy.map((p, i) => <button key={p.nazwa} type="button" aria-pressed={k.poziom === i} disabled={zajete} onClick={() => void rob('kanal', { poziom: i })}><b>{p.nazwa}</b><small>{p.koszt ? `${zl(p.koszt)} na tydzień` : 'nic nie kosztuje'}</small></button>)}</div>
    {k.poziom > 0 && <><p>Stała widownia: <b>{liczba(k.widzowie)} tys.</b>{k.wpadki ? ` Wpadki na antenie: ${k.wpadki}.` : ''}</p>{k.historia.length > 2 && <svg className="iskra" viewBox="0 0 200 40" role="img" aria-label="Widownia w czasie"><path d={k.historia.map((y, i) => `${i ? 'L' : 'M'}${((200 * i) / (k.historia.length - 1)).toFixed(1)} ${(37 - (34 * y) / m).toFixed(1)}`).join('')} fill="none" stroke="var(--moj)" strokeWidth="2.500" /></svg>}
      <div className="wybory-kart" role="group" aria-label="Ton">{k.tony.map((t) => <button key={t.id} type="button" aria-pressed={k.ton === t.id} disabled={zajete} onClick={() => void rob('kanal', { ton: t.id })}><b>{t.nazwa}</b><small>{t.opis}</small></button>)}</div></>}
  </Karta>;
}
function Kolo() {
  const { v, rob, zajete } = uzyjGry();
  const partia = uzyjPartii();
  const x = v.strategia;
  return <Karta tytul="Wspólne koło małych partii" dodatek={<Info>Kilka małych partii działa w parlamencie jak jeden klub, a przewodnictwo przechodzi z rąk do rąk. Partnerzy częściej głosują razem i przejmują od siebie wyborców, zamiast ich tracić.</Info>}>
    {x.kolo ? <><p>W kole: {x.kolo.czlonkowie.map((id) => <span key={id} className="pigulka"><Kropka kolor={partia(id)?.kolor ?? '#888'} />{partia(id)?.skrot}</span>)}. Przewodniczy {partia(x.kolo.przewodniczy)?.nazwa}.</p><button type="button" disabled={zajete} onClick={() => void rob('kolo', { partia: null })}>Rozwiąż koło</button></> : <p>{x.malaPartia ? 'Małe partie z tej samej strony sceny mogą połączyć siły bez utraty nazwy.' : 'Partia jest za duża na wspólne koło. To rozwiązanie dla ugrupowań do 12%.'}</p>}
    {x.malaPartia && <ul className="cele">{x.doKola.filter((c) => !x.kolo?.czlonkowie.includes(c.id)).map((c) => { const p = partia(c.id); return p && <li key={c.id}><Kropka kolor={p.kolor} /><span>{p.nazwa}<small>{c.mandaty ? ile(c.mandaty, MANDATY) : 'bez mandatów'}</small></span><small>relacje {c.relacja}</small><button type="button" disabled={zajete} onClick={() => void rob('kolo', { partia: c.id })}>Zaproś</button></li>; })}</ul>}
  </Karta>;
}
function Szyld() {
  const { v, rob, zajete } = uzyjGry();
  const x = v.strategia;
  const [d, ustaw] = useState({ nazwa: '', skrot: '', kolor: v.moja.kolor });
  return <Karta tytul="Nowy szyld" klasa="szeroko" dodatek={<Info>Nowa nazwa pomaga zostawić za sobą część starych afer, ale wyborcy muszą się jej nauczyć. Druga zmiana w krótkim czasie wygląda jak ucieczka.</Info>}>
    <p>Zmiana nazwy kosztuje {zl(x.kosztSzyldu)} i zdejmuje z partii {x.ulgaSzyldu}% zużytego zaufania. Rozpoznawalność spadnie.</p>
    <form className="pola" onSubmit={(e) => { e.preventDefault(); void rob('szyld', { ...d, nazwa: d.nazwa.trim(), skrot: d.skrot.trim() }); }}><label className="szeroko">Nowa nazwa<input value={d.nazwa} maxLength={60} onChange={(e) => ustaw({ ...d, nazwa: e.target.value })} /></label><label>Skrót<input value={d.skrot} maxLength={8} onChange={(e) => ustaw({ ...d, skrot: e.target.value })} /></label><label>Kolor<input type="color" value={d.kolor} onChange={(e) => ustaw({ ...d, kolor: e.target.value })} /></label><p className="wiersz"><Znak p={{ skrot: d.skrot || '?', kolor: d.kolor, logo: v.moja.logo ?? null }} duzy /><button type="submit" disabled={zajete || !d.nazwa.trim() || !d.skrot.trim()}>Zmień szyld</button></p></form>
    {x.szyldy.length > 0 && <ul className="drobne">{x.szyldy.map((q) => <li key={q.data}><Kropka kolor={q.kolor} />{q.nazwa} ({q.skrot}), do {dataDluga(q.data)}</li>)}</ul>}
  </Karta>;
}
