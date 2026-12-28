/** Rozmowa w studiu w noc wyborczą: prowadząca pyta, lider odpowiada, a jutro wszyscy to cytują. */
import { useEffect, useState } from 'react';
import { uzyjGry } from '../czesci.tsx';
import { Scena } from '../Sceny.tsx';
import { dzialacz } from '../postac.tsx';
import { zagraj } from '../dzwiek.ts';

export function RozmowaWStudiu({ pomin }: { pomin: () => void }) {
  const { v, rob, zajete } = uzyjGry();
  const [pytania] = useState(v.studio!.pytania);
  const [n, ustaw] = useState(0);
  const [padlo, ustawPadlo] = useState<{ tekst: string; opis: string }[]>([]);
  useEffect(() => zagraj('dzingiel'), []);
  const ja = v.partie.find((p) => p.id === v.gracz)!;
  const q = pytania[n];
  if (!q) return null;
  return <main className="rozmowa-studio" style={{ ['--moj' as string]: ja.kolor }}>
    <Scena nazwa="studio" kolor={ja.kolor} ludzie={[{ ...dzialacz(3, `studio-${v.ziarno}`), kolor: '#1f4e79' }, { nazwa: ja.lider, plec: ja.plecLidera, wiek: ja.wiekLidera, kolor: ja.kolor }]} />
    <div className="rozmowa-tresc"><p className="na-zywo-studio">● Na żywo, pytanie {n + 1} z {pytania.length}</p>{padlo.map((x) => <p key={x.tekst} className="drobne">„{x.tekst}” {x.opis}</p>)}
      <h1>{q.pytanie}</h1><div className="opcje">{q.odpowiedzi.map((o) => <button key={o.id} type="button" disabled={zajete} onClick={() => { const ostatnie = n + 1 >= pytania.length; void rob('studio', { pytanie: q.id, odpowiedz: o.id, ostatnie }).then((x) => { ustawPadlo((l) => [...l, { tekst: o.tekst, opis: x.tekst }]); if (ostatnie) pomin(); else ustaw(n + 1); }); }}><b>„{o.tekst}”</b></button>)}</div>
      <p><button type="button" className="cichy" onClick={() => { void rob('studio', { pytanie: q.id, odpowiedz: '', ostatnie: true }).then(pomin); }}>Wyjdź bez komentarza</button></p></div></main>;
}
