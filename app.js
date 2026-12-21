(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const app = $("#app"), vrh = $("#vrh"), dij = $("#dijalog");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const dd = n => String(n).padStart(2, "0");
  const F = window.Format = {
    datum: iso => { const [g, m, d] = iso.split("-"); return `${d}.${m}.${g}.`; },
    dan: t => { const d = new Date(t); return `${dd(d.getDate())}.${dd(d.getMonth() + 1)}.${d.getFullYear()}.`; },
    sat: t => { const d = new Date(t); return `${dd(d.getHours())}:${dd(d.getMinutes())}`; }
  };
  const danas = () => { const d = new Date(); return `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`; };
  // "1.200,50" i "1200.5" su brojevi; prazno -> null; neispravno -> NaN
  const uBroj = s => {
    s = String(s).replace(/\s/g, "");
    if (!s) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  };
  const mem = {
    uzmi(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    stavi(k, d) { try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) { /* nedostupno */ } },
    brisi(k) { try { localStorage.removeItem(k); } catch (e) { /* nedostupno */ } }
  };
  const NACRT = "revers-nacrt", S = window.STATUSI;
  const MEJL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

  let ja = null, reversi = null, tab = "aktivni", upit = "", greskaPrijave = "", tajmer;
  const st = s => `<span class="st ${esc(s)}">${esc(S[s] || s)}</span>`;
  const javi = t => { const p = $("#poruka"); p.textContent = t; p.classList.add("on"); clearTimeout(tajmer); tajmer = setTimeout(() => p.classList.remove("on"), 4500); };
  const zavrsen = r => r.status === "vracen" || r.status === "storniran";

  function zaglavlje() {
    vrh.hidden = !ja;
    if (!ja) return;
    vrh.innerHTML = `<div class="vrh-red"><a href="#/">Servisni revers<small>${esc(window.FIRMA.naziv)} · ${esc(ja.ime)}</small></a>${Store.proba ? "" : `<button id="odjava">Odjavi se</button>`}</div>
      ${Store.proba ? `<div class="proba">Probni režim: podaci su samo na ovom uređaju. Ne unosi prave klijente.</div>` : ""}`;
    const o = $("#odjava"); if (o) o.onclick = () => { mem.brisi(NACRT); Store.odjavi(); };
  }

  function prijava() {
    app.innerHTML = `<form class="card prijava"><h1>Servisni revers</h1>
      <label>Mejl<input name="m" type="email" autocomplete="username" required></label>
      <label>Lozinka<input name="l" type="password" autocomplete="current-password" required></label>
      <p class="greska" role="alert">${esc(greskaPrijave)}</p>
      <button class="btn" style="width:100%">Prijavi se</button>
      <button type="button" class="link">Zaboravljena lozinka</button></form>`;
    const f = $("form"), g = $(".greska");
    f.onsubmit = async e => {
      e.preventDefault(); g.textContent = ""; greskaPrijave = "";
      const b = $(".btn", f); b.disabled = true;
      try { await Store.prijava(f.m.value.trim(), f.l.value); }
      catch (x) { g.textContent = x.status === 400 ? "Pogrešan mejl ili lozinka." : x.status === 429 ? "Previše pokušaja. Sačekaj nekoliko minuta." : "Prijava nije uspela. Proveri internet."; b.disabled = false; }
    };
    $(".link").onclick = async () => {
      const m = f.m.value.trim();
      if (!m) { g.textContent = "Prvo upiši mejl."; return; }
      try { await Store.lozinka(m); javi("Ako nalog postoji, stići će mejl za novu lozinku."); } catch (x) { g.textContent = "Slanje nije uspelo. Pokušaj kasnije."; }
    };
  }
  function novaLozinka() {
    vrh.hidden = true;
    app.innerHTML = `<form class="card prijava"><h1>Nova lozinka</h1><label>Nova lozinka <small>(bar 10 znakova)</small><input name="l" type="password" autocomplete="new-password" minlength="10" required></label><p class="greska" role="alert"></p><button class="btn" style="width:100%">Sačuvaj lozinku</button></form>`;
    $("form").onsubmit = async e => { e.preventDefault(); try { await Store.novaLozinka(e.target.l.value); } catch (x) { $(".greska").textContent = "Lozinka nije sačuvana. Zatraži nov link i izaberi drugu lozinku."; } };
  }

  const poslednji = r => [...r.istorija].reverse().find(z => S[z.tip]) || r.istorija[0];
  function redovi() {
    const q = upit.trim().toLowerCase();
    const l = reversi.filter(r => (tab === "svi" || zavrsen(r) === (tab === "zavrseni")) && (!q || String(r.broj) === q ||
      [r.klijent, r.kontakt, r.telefon, r.opis, ...r.stavke.flatMap(s => [s.naziv, s.sn])].join(" ").toLowerCase().includes(q)));
    $("#rez").innerHTML = l.length ? `<ul class="lista">${l.map(r => `<li><a href="#/r/${r.broj}"><span class="br">${r.broj}</span>
      <span class="ko"><b>${esc(r.klijent)}</b><span>${esc(r.stavke.map(s => s.naziv + (s.sn ? " (" + s.sn + ")" : "")).join(", "))}</span></span>
      <span class="desno">${st(r.status)}<br>${F.dan(poslednji(r).t)}</span></a></li>`).join("")}</ul>`
      : `<p class="prazno">${q ? "Nema reversa za ovu pretragu." : tab === "zavrseni" ? "Još nema završenih reversa." : "Nema reversa. Klikni na „Novi revers“ da napraviš prvi."}</p>`;
  }
  function lista() {
    const n = t => reversi.filter(r => t === "svi" || zavrsen(r) === (t === "zavrseni")).length;
    app.innerHTML = `<div class="alat"><input type="search" id="q" aria-label="Pretraga" placeholder="Broj, klijent, mašina, serijski broj" value="${esc(upit)}"><a class="btn" href="#/novi">+ Novi revers</a></div>
      <div class="tabovi">${[["aktivni", "Aktivni"], ["zavrseni", "Završeni"], ["svi", "Svi"]].map(([k, t]) => `<button data-t="${k}" aria-pressed="${tab === k}">${t} (${n(k)})</button>`).join("")}</div>
      <div id="rez"></div><button class="link" id="csv">Izvezi sve za Excel (CSV)</button>`;
    redovi();
    $("#q").oninput = e => { upit = e.target.value; redovi(); };
    app.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tab = b.dataset.t; lista(); });
    $("#csv").onclick = csv;
  }
  function csv() {
    const c = v => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
    const red = [["Broj", "Datum", "Status", "Klijent", "Kontakt", "Telefon", "Mejl", "Mašine", "Opis", "Izdao", "Odobrio", "Primio", "Istorija"]];
    reversi.forEach(r => red.push([r.broj, F.datum(r.datum), S[r.status], r.klijent, r.kontakt, r.telefon, r.email,
      r.stavke.map(s => `${s.naziv}${s.sn ? " SN " + s.sn : ""} x${s.kolicina}`).join("; "), r.opis, r.izdao, r.odobrio, r.primio,
      r.istorija.map(z => `${F.dan(z.t)} ${S[z.tip] || z.tip} (${z.ko})`).join("; ")]));
    preuzmi(new File(["\ufeff" + red.map(r => r.map(c).join(";")).join("\r\n")], `Reversi-${danas()}.csv`, { type: "text/csv" }));
  }
  function preuzmi(f) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  function forma(stari) {
    const nacrt = stari ? null : mem.uzmi(NACRT);
    const d = stari || nacrt || { datum: danas(), primio: Store.proba ? "" : ja.ime, stavke: [{}] };
    const p = (ime, natpis, x = "", cls = "") => `<label class="${cls}">${natpis}<input name="${ime}" value="${esc(d[ime])}" ${x}></label>`;
    app.innerHTML = `<form novalidate><h1>${stari ? "Izmena reversa br. " + stari.broj : "Novi revers"}</h1>
      ${nacrt ? `<p>Vraćen je nesačuvan unos. <button type="button" class="link" id="isprazni">Isprazni formular</button></p>` : ""}
      <section class="card"><h2>Klijent</h2><div class="polja">
        ${p("klijent", "Primljeno od (firma ili ime) *", 'maxlength="150"', "ceo")}
        ${p("kontakt", "Kontakt osoba", 'maxlength="100"')}${p("telefon", "Telefon", 'type="tel" maxlength="40"')}
        ${p("email", "Mejl klijenta", 'type="email" maxlength="120"')}${p("datum", "Datum *", 'type="date"')}</div></section>
      <section class="card"><h2>Mašine i oprema</h2><div id="stavke"></div><button type="button" class="btn sek" id="dodaj">+ Dodaj stavku</button></section>
      <section class="card"><label>Opis kvara / napomena<textarea name="opis" maxlength="1500">${esc(d.opis)}</textarea></label></section>
      <section class="card"><h2>Imena na dnu reversa</h2><div class="polja">
        ${p("izdao", "Izdao (predaje mašinu)", 'maxlength="100"')}${p("primio", "Primio (serviser)", 'maxlength="100"')}${p("odobrio", "Odobrio", 'maxlength="100"')}</div></section>
      <p class="greska" role="alert"></p>
      <div class="akcije"><button class="btn" id="sacuvaj">${stari ? "Sačuvaj izmene" : "Napravi revers"}</button><a class="btn sek" href="${stari ? "#/r/" + stari.broj : "#/"}">Otkaži</a></div></form>`;
    const f = $("form"), kut = $("#stavke"), polja = f.elements;
    const dodaj = (s = {}) => {
      const e = document.createElement("div"); e.className = "stavka";
      e.innerHTML = `<div class="stavka-g"><label>Naziv *<input data-p="naziv" maxlength="200" value="${esc(s.naziv)}"></label>
        <label>Količina<input data-p="kolicina" inputmode="decimal" value="${esc(String(s.kolicina ?? 1).replace(".", ","))}"></label>
        <label>Serijski broj<input data-p="sn" maxlength="80" value="${esc(s.sn)}"></label></div>
        <div class="stavka-d"><button type="button" class="link">Ukloni</button></div>`;
      $("button", e).onclick = () => { if (kut.children.length > 1) { e.remove(); promena(); } else javi("Revers mora imati bar jednu stavku."); };
      kut.append(e);
    };
    const sirovo = () => ({
      ...Object.fromEntries(["klijent", "kontakt", "telefon", "email", "datum", "opis", "izdao", "primio", "odobrio"].map(k => [k, polja[k].value.trim()])),
      stavke: [...kut.children].map(e => { const v = k => $(`[data-p=${k}]`, e).value.trim(); return { naziv: v("naziv"), sn: v("sn"), kolicina: v("kolicina") }; })
    });
    const racun = () => { $("#dodaj").hidden = kut.children.length >= 13; }; // koliko redova ima obrazac
    const promena = () => { racun(); if (!stari) mem.stavi(NACRT, sirovo()); };
    d.stavke.forEach(s => dodaj(s)); racun();
    f.oninput = promena;
    $("#dodaj").onclick = () => { dodaj(); promena(); $("input", kut.lastElementChild).focus(); };
    if (nacrt) $("#isprazni").onclick = () => { mem.brisi(NACRT); forma(); };
    f.onsubmit = async e => {
      e.preventDefault();
      const g = $(".greska", f), s = sirovo(); g.textContent = "";
      const stop = (t, el) => { g.textContent = t; if (el) el.focus(); };
      if (!s.klijent) return stop("Upiši od koga je mašina primljena.", polja.klijent);
      if (s.email && !MEJL.test(s.email)) return stop("Mejl klijenta nije ispravan.", polja.email);
      if (!s.datum) return stop("Izaberi datum.", polja.datum);
      for (let i = 0; i < s.stavke.length; i++) {
        const x = s.stavke[i], el = k => $(`[data-p=${k}]`, kut.children[i]), kol = uBroj(x.kolicina);
        if (!x.naziv) return stop(`Upiši naziv za stavku ${i + 1}.`, el("naziv"));
        if (!kol) return stop(`Količina za stavku ${i + 1} nije ispravna.`, el("kolicina"));
        s.stavke[i] = { naziv: x.naziv, sn: x.sn, kolicina: kol };
      }
      const b = $("#sacuvaj"); b.disabled = true;
      try {
        let broj;
        if (stari) { broj = stari.broj; await Store.promeni(broj, stari.istorija.length, "izmenjen", s); }
        else { broj = await Store.novi(s); mem.brisi(NACRT); }
        javi(stari ? "Izmene su sačuvane." : `Napravljen je revers br. ${broj}.`);
        location.replace("#/r/" + broj);
      } catch (x) { stop(x.message); b.disabled = false; }
    };
  }

  function potvrda(r, tip, pitanje, dugme, napomena) {
    dij.innerHTML = `<h2>${esc(pitanje)}</h2><p>U istoriju se upisuje: ${F.dan(new Date())} ${esc(S[tip])} (${esc(ja.ime)}).</p>
      <button class="btn" id="da">${esc(dugme)}</button><button class="btn sek" id="ne">Otkaži</button>`;
    if (!dij.open) dij.showModal();
    $("#ne").onclick = () => dij.close();
    $("#da").onclick = async e => {
      e.target.disabled = true;
      try { await Store.promeni(r.broj, r.istorija.length, tip, null, napomena); javi("Status je sada: " + S[tip] + "."); } catch (x) { javi(x.message); }
      dij.close();
    };
  }

  // Preuzme PDF i ponudi tekst za mejl. tip: "poslat" ili "vracen"
  async function obavesti(r, tip, dugme) {
    const vraca = tip === "vracen", menja = r.status !== tip;
    dugme.disabled = true;
    let fajl;
    try { fajl = await window.napraviPDF(r); } catch (e) { javi(e.message); return; } finally { dugme.disabled = false; }
    preuzmi(fajl);
    const deli = matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [fajl] });
    dij.innerHTML = `<h2>${vraca ? "Vraćanje mašine" : "Obaveštenje klijentu"}, revers br. ${r.broj}</h2>
      <p>${esc(fajl.name)} je preuzet. Pošalji ga klijentu iz svog mejla${r.email ? " na " + esc(r.email) : ""}.</p>
      <label>Tekst za mejl<textarea id="tekst" readonly>${esc(window.SABLONI[tip])}</textarea></label>
      <button class="btn sek" id="kopiraj">Kopiraj tekst</button>
      ${deli ? `<button class="btn sek" id="deli">Podeli PDF (mejl, Viber…)</button>` : ""}
      ${menja ? `<button class="btn" id="upisi">${vraca ? "Mašina je vraćena" : "Poslato je"}, upiši „${esc(S[tip])}“</button>` : ""}
      <button class="btn sek" id="zat">${menja ? "Još nije, zatvori" : "Zatvori"}</button>`;
    dij.showModal();
    $("#kopiraj").onclick = async e => {
      try { await navigator.clipboard.writeText(window.SABLONI[tip]); e.target.textContent = "Tekst je kopiran"; }
      catch (x) { $("#tekst").select(); e.target.textContent = "Tekst je označen, kopiraj ga ručno"; }
    };
    if (deli) $("#deli").onclick = () => navigator.share({ files: [fajl] }).catch(() => {});
    $("#zat").onclick = () => dij.close();
    const u = $("#upisi"); if (u) u.onclick = async () => {
      u.disabled = true;
      try { await Store.promeni(r.broj, r.istorija.length, tip); javi("Status je sada: " + S[tip] + "."); } catch (x) { javi(x.message); }
      dij.close();
    };
  }

  function detalj(r) {
    const red = (a, b) => b ? `<dt>${a}</dt><dd>${esc(b)}</dd>` : "";
    const prvi = r.status === "kreiran", kraj = zavrsen(r);
    const raniji = [...r.istorija].reverse().filter(z => S[z.tip])[1];
    const nazad = prvi ? null : raniji ? raniji.tip : "kreiran";
    app.innerHTML = `<div class="det-vrh"><h1>Revers br. ${r.broj}</h1>${st(r.status)}</div>
      <div class="akcije">
        ${kraj ? "" : `<button class="btn ${prvi ? "" : "sek"}" id="obav">${prvi ? "Obavesti" : "Obavesti ponovo"}</button><button class="btn ${prvi ? "sek" : ""}" id="vrati">Vrati mašinu</button>`}
        <button class="btn sek" id="pdf">Preuzmi PDF</button>
        ${kraj ? "" : `<a class="btn sek" href="#/r/${r.broj}/izmeni">Izmeni podatke</a>`}</div>
      <div class="det"><div><section class="card"><h2>Podaci</h2><dl>${red("Klijent", r.klijent)}${red("Kontakt", r.kontakt)}${red("Telefon", r.telefon)}${red("Mejl", r.email)}${red("Datum", F.datum(r.datum))}${red("Opis kvara", r.opis)}${red("Izdao", r.izdao)}${red("Primio", r.primio)}${red("Odobrio", r.odobrio)}</dl></section>
      <section class="card"><h2>Mašine i oprema</h2><table><thead><tr><th>Naziv</th><th class="n">Kol.</th><th>Serijski broj</th></tr></thead><tbody>
        ${r.stavke.map(s => `<tr><td>${esc(s.naziv)}</td><td class="n">${String(s.kolicina).replace(".", ",")}</td><td>${esc(s.sn)}</td></tr>`).join("")}</tbody></table></section></div>
      <section class="card"><h2>Istorija</h2><ol class="log">${r.istorija.map(z => `<li class="${S[z.tip] ? "" : "izmena"}"><b>${F.dan(z.t)}</b> ${esc(S[z.tip] || "izmenjeni podaci")}<span>${F.sat(z.t)}, ${esc(z.ko)}${z.napomena ? "<br>" + esc(z.napomena) : ""}</span></li>`).join("")}</ol>
        ${nazad ? `<button class="link" id="nazad">Pogrešan status? Vrati na „${esc(S[nazad])}“</button><br>` : ""}
        ${kraj ? "" : `<button class="link" id="storno">Revers je napravljen greškom? Storniraj</button>`}</section></div>
      <a class="link" href="#/">← Svi reversi</a>`;
    const klik = (id, fn) => { const e = $("#" + id); if (e) e.onclick = fn; };
    klik("obav", e => obavesti(r, "poslat", e.currentTarget));
    klik("vrati", e => obavesti(r, "vracen", e.currentTarget));
    klik("pdf", async e => { e.target.disabled = true; try { preuzmi(await window.napraviPDF(r)); } catch (x) { javi(x.message); } e.target.disabled = false; });
    klik("nazad", () => potvrda(r, nazad, `Vratiti status na „${S[nazad]}“?`, "Da, vrati", "ispravka statusa"));
    klik("storno", () => potvrda(r, "storniran", `Stornirati revers br. ${r.broj}?`, "Da, storniraj"));
  }

  function prikaz(izBaze) {
    zaglavlje();
    if (!ja) return prijava();
    if (!reversi) { app.innerHTML = `<p class="prazno">Učitavanje reversa…</p>`; return; }
    // osvežavanje iz baze ne sme da obriše započeti unos ni pretragu
    if (izBaze && $("form", app)) return;
    if (izBaze && document.activeElement && document.activeElement.id === "q") return redovi();
    if (!izBaze) { if (dij.open) dij.close(); scrollTo(0, 0); }
    if (location.hash === "#/novi") return forma();
    const m = location.hash.match(/^#\/r\/(\d+)(\/izmeni)?$/);
    if (m) {
      const r = reversi.find(x => x.broj === Number(m[1]));
      if (!r) { app.innerHTML = `<p class="prazno">Revers br. ${m[1]} ne postoji.<br><a class="link" href="#/">Svi reversi</a></p>`; return; }
      return m[2] && !zavrsen(r) ? forma(r) : detalj(r);
    }
    lista();
  }
  addEventListener("hashchange", () => prikaz(false));
  Store.start(s => {
    ja = s.korisnik; reversi = null;
    if (s.novaLozinka) return novaLozinka();
    if (s.greska) greskaPrijave = s.greska;
    prikaz(false);
    if (ja) Store.prati(l => { const prvi = !reversi; reversi = l.sort((a, b) => b.broj - a.broj); prikaz(!prvi); },
      () => { app.innerHTML = `<p class="prazno">Ne mogu da učitam reverse. Proveri internet i otvori aplikaciju ponovo.</p>`; });
  });
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
})();
