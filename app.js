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
  // "21/12/2026", "21.12.2026." -> "2026-12-21"; neispravan datum -> ""
  const uISO = s => {
    const m = s.trim().match(/^(\d{1,2})[./\- ]+(\d{1,2})[./\- ]+(\d{4})\.?$/);
    if (!m) return "";
    const [, d, me, g] = m.map(Number), x = new Date(g, me - 1, d);
    return x.getMonth() === me - 1 && x.getDate() === d && g >= 2000 ? `${g}-${dd(me)}-${dd(d)}` : "";
  };
  const kosa = iso => iso ? iso.split("-").reverse().join("/") : "";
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

  let ja = null, reversi = null, tab = "aktivni", upit = "", greskaPrijave = "", tajmer;
  const st = s => `<span class="st ${esc(s)}">${esc(S[s] || s)}</span>`;
  const javi = t => { const p = $("#poruka"); p.textContent = t; p.classList.add("on"); clearTimeout(tajmer); tajmer = setTimeout(() => p.classList.remove("on"), 4500); };
  const zavrsen = r => r.status === "vracen" || r.status === "storniran";

  function zaglavlje() {
    vrh.hidden = !ja;
    if (!ja) return;
    vrh.innerHTML = `<div class="vrh-red"><a href="#/" aria-label="Početna"><img src="logo.png" alt="${esc(window.FIRMA.naziv)}" height="36"><span>Servisni revers<small>${esc(ja.ime)}</small></span></a>${Store.proba ? "" : `<button id="odjava">Odjavi se</button>`}</div>
      ${Store.proba ? `<div class="proba">Probni režim: podaci su samo na ovom uređaju. Ne unosi prave klijente.</div>` : ""}`;
    const o = $("#odjava"); if (o) o.onclick = () => { mem.brisi(NACRT); Store.odjavi(); };
  }

  function prijava() {
    app.innerHTML = `<form class="card prijava"><img src="logo.png" alt="${esc(window.FIRMA.naziv)}"><h1>Servisni revers</h1>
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
  function novaLozinka(prva) {
    vrh.hidden = true;
    app.innerHTML = `<form class="card prijava"><img src="logo.png" alt="${esc(window.FIRMA.naziv)}"><h1>${prva ? "Promeni početnu lozinku" : "Nova lozinka"}</h1>
      ${prva ? `<p>Ovo je tvoja prva prijava. Pre rada izaberi svoju lozinku, koju znaš samo ti.</p>` : ""}
      <label>Nova lozinka <small>(bar 10 znakova)</small><input name="l" type="password" autocomplete="new-password" minlength="10" required></label>
      <label>Ponovi novu lozinku<input name="l2" type="password" autocomplete="new-password" required></label>
      <p class="greska" role="alert"></p><button class="btn crv" style="width:100%">Sačuvaj lozinku</button>
      <button type="button" class="link" id="odjava2">Odjavi se</button></form>`;
    const f = $("form"), g = $(".greska", f);
    $("#odjava2").onclick = () => Store.odjavi();
    f.onsubmit = async e => {
      e.preventDefault(); g.textContent = "";
      if (f.l.value.length < 10) { g.textContent = "Lozinka mora imati bar 10 znakova."; return f.l.focus(); }
      if (f.l.value !== f.l2.value) { g.textContent = "Lozinke se ne poklapaju."; return f.l2.focus(); }
      const b = $(".btn", f); b.disabled = true;
      try { await Store.novaLozinka(f.l.value); }
      catch (x) {
        g.textContent = /different|same/i.test(x.message) ? "Nova lozinka mora biti drugačija od početne." : /weak|short|characters/i.test(x.message) ? "Lozinka je preslaba. Izaberi dužu ili složeniju." : "Lozinka nije sačuvana. Proveri internet i pokušaj ponovo.";
        b.disabled = false;
      }
    };
  }

  const poslednji = r => [...r.istorija].reverse().find(z => S[z.tip]) || r.istorija[0];
  const dana = n => n === 0 ? "od danas" : `${n} ${n % 10 === 1 && n % 100 !== 11 ? "dan" : "dana"}`;
  const naServisu = r => { const a = new Date(r.istorija[0].t), b = new Date(); return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); };
  function redovi() {
    const q = upit.trim().toLowerCase();
    const l = reversi.filter(r => (tab === "svi" || zavrsen(r) === (tab === "zavrseni")) && (!q || String(r.broj) === q ||
      [r.klijent, r.telefon, r.opis, ...r.stavke.flatMap(s => [s.naziv, s.sn, s.inv])].join(" ").toLowerCase().includes(q)));
    $("#rez").innerHTML = l.length ? `<ul class="lista">${l.map(r => `<li><a href="#/r/${r.broj}"><span class="br">${r.broj}</span>
      <span class="ko"><b>${esc(r.klijent)}</b><span>${esc(r.stavke.map(s => s.naziv + (s.inv ? " (inv. " + s.inv + ")" : s.sn ? " (" + s.sn + ")" : "")).join(", "))}</span></span>
      <span class="desno">${st(r.status)}<small>${zavrsen(r) ? F.dan(poslednji(r).t) : "na servisu " + dana(naServisu(r))}</small></span></a></li>`).join("")}</ul>`
      : `<p class="prazno">${q ? "Nema reversa za ovu pretragu." : tab === "zavrseni" ? "Još nema završenih reversa." : "Nema reversa. Klikni na „Novi revers“ da napraviš prvi."}</p>`;
  }
  function lista() {
    const n = t => reversi.filter(r => t === "svi" || zavrsen(r) === (t === "zavrseni")).length;
    const mesec = danas().slice(0, 7), kad = r => { const d = new Date(poslednji(r).t); return `${d.getFullYear()}-${dd(d.getMonth() + 1)}`; };
    app.innerHTML = `<section class="hero"><div class="hero-g"><h1>Mašine na servisu</h1><a class="btn crv" href="#/novi">+ Novi revers</a></div>
        <div class="brojke"><div><b>${n("aktivni")}</b>trenutno na servisu</div><div><b>${reversi.filter(r => r.status === "kreiran").length}</b>čeka slanje klijentu</div><div><b>${reversi.filter(r => r.status === "vracen" && kad(r) === mesec).length}</b>vraćeno ovog meseca</div></div></section>
      <div class="alat"><input type="search" id="q" aria-label="Pretraga" placeholder="Broj, klijent, mašina, serijski broj" value="${esc(upit)}"></div>
      <div class="tabovi">${[["aktivni", "Aktivni"], ["zavrseni", "Završeni"], ["svi", "Svi"]].map(([k, t]) => `<button data-t="${k}" aria-pressed="${tab === k}">${t} (${n(k)})</button>`).join("")}</div>
      <div id="rez"></div><button class="link" id="csv">Izvezi sve za Excel (CSV)</button>`;
    redovi();
    $("#q").oninput = e => { upit = e.target.value; redovi(); };
    app.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tab = b.dataset.t; lista(); });
    $("#csv").onclick = csv;
  }
  function csv() {
    const c = v => { v = String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
    const red = [["Broj", "Datum", "Status", "Klijent", "Telefon", "Mašine", "Opis", "Izdao", "Odobrio", "Istorija"]];
    reversi.forEach(r => red.push([r.broj, F.datum(r.datum), S[r.status], r.klijent, r.telefon,
      r.stavke.map(s => `${s.naziv}${s.sn ? " SN " + s.sn : ""}${s.inv ? " INV " + s.inv : ""} x${s.kolicina}`).join("; "), r.opis, r.izdao, r.odobrio,
      r.istorija.map(z => `${F.dan(z.t)} ${S[z.tip] || z.tip} (${z.ko})`).join("; ")]));
    preuzmi(new File(["\ufeff" + red.map(r => r.map(c).join(";")).join("\r\n")], `Reversi-${danas()}.csv`, { type: "text/csv" }));
  }
  function preuzmi(f) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  function forma(stari) {
    const nacrt = stari ? null : mem.uzmi(NACRT);
    const d = stari || nacrt || { datum: danas(), odobrio: Store.proba ? "" : ja.ime, stavke: [{}] };
    const p = (ime, natpis, x = "", cls = "") => `<label class="${cls}">${natpis}<input name="${ime}" value="${esc(d[ime])}" ${x}></label>`;
    app.innerHTML = `<form novalidate><h1>${stari ? "Izmena reversa br. " + stari.broj : "Novi revers"}</h1>
      ${nacrt ? `<p>Vraćen je nesačuvan unos. <button type="button" class="link" id="isprazni">Isprazni formular</button></p>` : ""}
      <section class="card"><h2>Klijent</h2><div class="polja">
        ${p("klijent", "Primljeno od (firma ili ime) *", 'maxlength="150"', "ceo")}
        <label>Datum * <small>(dan/mesec/godina)</small><span class="datum"><input name="datum" inputmode="numeric" placeholder="dd/mm/gggg" maxlength="11" autocomplete="off" value="${esc(kosa(d.datum))}"><span class="kal"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v5M16 2v5"/></svg><input type="date" id="kal" aria-label="Izaberi datum iz kalendara" value="${esc(d.datum)}"></span></span></label>
        ${p("telefon", "Kontakt telefon", 'type="tel" inputmode="tel" maxlength="40" autocomplete="off"')}</div></section>
      <section class="card"><h2>Mašine i oprema</h2><div id="stavke"></div><button type="button" class="btn sek" id="dodaj">+ Dodaj stavku</button></section>
      <section class="card"><label>Opis kvara / napomena<textarea name="opis" maxlength="1500">${esc(d.opis)}</textarea></label></section>
      <section class="card"><h2>Imena na dnu reversa</h2><div class="polja">
        ${p("izdao", "Izdao", 'maxlength="100"')}${p("odobrio", "Odobrio", 'maxlength="100"')}</div><p class="pom">„Primio“ ostaje prazno na PDF-u, za potpis i pečat klijenta.</p></section>
      <p class="greska" role="alert"></p>
      <div class="akcije"><button class="btn crv" id="sacuvaj">${stari ? "Sačuvaj izmene" : "Napravi revers"}</button><a class="btn sek" href="${stari ? "#/r/" + stari.broj : "#/"}">Otkaži</a></div></form>`;
    const f = $("form"), kut = $("#stavke"), polja = f.elements;
    const dodaj = (s = {}) => {
      const e = document.createElement("div"); e.className = "stavka";
      e.innerHTML = `<div class="stavka-g"><label>Naziv *<input data-p="naziv" maxlength="200" value="${esc(s.naziv)}"></label>
        <label>Količina<input data-p="kolicina" inputmode="decimal" value="${esc(String(s.kolicina ?? 1).replace(".", ","))}"></label>
        <label>Serijski broj<input data-p="sn" maxlength="80" value="${esc(s.sn)}"></label>
        <label>Inv. broj *<input data-p="inv" maxlength="80" value="${esc(s.inv)}"></label></div>
        <div class="stavka-d"><button type="button" class="link">Ukloni</button></div>`;
      $("button", e).onclick = () => { if (kut.children.length > 1) { e.remove(); promena(); } else javi("Revers mora imati bar jednu stavku."); };
      kut.append(e);
    };
    const sirovo = () => ({
      ...Object.fromEntries(["klijent", "datum", "telefon", "opis", "izdao", "odobrio"].map(k => [k, polja[k].value.trim()])),
      datum: uISO(polja.datum.value),
      stavke: [...kut.children].map(e => { const v = k => $(`[data-p=${k}]`, e).value.trim(); return { naziv: v("naziv"), sn: v("sn"), inv: v("inv"), kolicina: v("kolicina") }; })
    });
    const racun = () => { $("#dodaj").hidden = kut.children.length >= 13; }; // koliko redova ima obrazac
    const promena = () => { racun(); if (!stari) mem.stavi(NACRT, sirovo()); };
    d.stavke.forEach(s => dodaj(s)); racun();
    f.oninput = promena;
    const kal = $("#kal");
    kal.onclick = () => { try { kal.showPicker(); } catch (e) { /* stariji telefoni sami otvaraju kalendar */ } };
    kal.oninput = () => { if (kal.value) polja.datum.value = kosa(kal.value); };
    polja.datum.onchange = () => { const i = uISO(polja.datum.value); if (i) { polja.datum.value = kosa(i); kal.value = i; } };
    $("#dodaj").onclick = () => { dodaj(); promena(); $("input", kut.lastElementChild).focus(); };
    if (nacrt) $("#isprazni").onclick = () => { mem.brisi(NACRT); forma(); };
    f.onsubmit = async e => {
      e.preventDefault();
      const g = $(".greska", f), s = sirovo(); g.textContent = "";
      const stop = (t, el) => { g.textContent = t; if (el) el.focus(); };
      if (!s.klijent) return stop("Upiši od koga je mašina primljena.", polja.klijent);
      if (!s.datum) return stop("Datum nije ispravan. Upiši ga kao dan/mesec/godina, npr. " + kosa(danas()) + ".", polja.datum);
      for (let i = 0; i < s.stavke.length; i++) {
        const x = s.stavke[i], el = k => $(`[data-p=${k}]`, kut.children[i]), kol = uBroj(x.kolicina);
        if (!x.naziv) return stop(`Upiši naziv za stavku ${i + 1}.`, el("naziv"));
        if (!kol) return stop(`Količina za stavku ${i + 1} nije ispravna.`, el("kolicina"));
        if (!x.inv) return stop(`Upiši inventarski broj za stavku ${i + 1}.`, el("inv"));
        s.stavke[i] = { naziv: x.naziv, sn: x.sn, inv: x.inv, kolicina: kol };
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
      <p>Preuzet je fajl „${esc(fajl.name)}“. Pošalji ga klijentu iz svog mejla.</p>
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
    const red3 = ["kreiran", "poslat", "vracen"], gde = red3.indexOf(r.status);
    const koraci = gde < 0 ? "" : `<ol class="koraci">${red3.map((k, i) => {
      const z = i <= gde && [...r.istorija].reverse().find(x => x.tip === k);
      return `<li class="${i <= gde ? "da" : ""}"${i === gde ? ' aria-current="step"' : ""}><i>${i <= gde ? "✓" : i + 1}</i><b>${esc(S[k])}</b><span>${z ? F.dan(z.t) : i < gde ? "preskočeno" : "sledi"}</span></li>`;
    }).join("")}</ol>`;
    app.innerHTML = `<section class="hero det-h"><a href="#/">← Svi reversi</a><div class="det-vrh"><h1>Revers br. ${r.broj}</h1>${st(r.status)}</div><p>${esc(r.klijent)}</p>${koraci}</section>
      <div class="akcije">
        ${kraj ? "" : `<button class="btn ${prvi ? "crv" : "sek"}" id="obav">${prvi ? "Obavesti" : "Obavesti ponovo"}</button><button class="btn ${prvi ? "sek" : "crv"}" id="vrati">Vrati mašinu</button>`}
        <button class="btn sek" id="pdf">Preuzmi PDF</button>
        ${kraj ? "" : `<a class="btn sek" href="#/r/${r.broj}/izmeni">Izmeni podatke</a>`}</div>
      <div class="det"><div><section class="card"><h2>Podaci</h2><dl>${red("Klijent", r.klijent)}${red("Telefon", r.telefon)}${red("Datum", F.datum(r.datum))}${red("Opis kvara", r.opis)}${red("Izdao", r.izdao)}${red("Odobrio", r.odobrio)}</dl></section>
      <section class="card"><h2>Mašine i oprema</h2><table><thead><tr><th>Naziv</th><th class="n">Kol.</th><th>Serijski broj</th><th>Inv. broj</th></tr></thead><tbody>
        ${r.stavke.map(s => `<tr><td>${esc(s.naziv)}</td><td class="n">${String(s.kolicina).replace(".", ",")}</td><td>${esc(s.sn)}</td><td>${esc(s.inv)}</td></tr>`).join("")}</tbody></table></section></div>
      <section class="card"><h2>Istorija</h2><ol class="log">${r.istorija.map(z => `<li class="${S[z.tip] ? "" : "izmena"}"><b>${F.dan(z.t)}</b> ${esc(S[z.tip] || "izmenjeni podaci")}<span>${F.sat(z.t)}, ${esc(z.ko)}${z.napomena ? "<br>" + esc(z.napomena) : ""}</span></li>`).join("")}</ol>
        ${nazad ? `<button class="link" id="nazad">Pogrešan status? Vrati na „${esc(S[nazad])}“</button><br>` : ""}
        ${kraj ? "" : `<button class="link" id="storno">Revers je napravljen greškom? Storniraj</button>`}</section></div>`;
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
    if (s.novaLozinka) return novaLozinka(s.prva);
    if (s.greska) greskaPrijave = s.greska;
    prikaz(false);
    if (ja) Store.prati(l => { const prvi = !reversi; reversi = l.sort((a, b) => b.broj - a.broj); prikaz(!prvi); },
      () => { app.innerHTML = `<p class="prazno">Ne mogu da učitam reverse. Proveri internet i otvori aplikaciju ponovo.</p>`; });
  });
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
})();
