// Čuvanje podataka: Supabase (pravi rad) ili localStorage (probni režim)
(function () {
  "use strict";
  const SUKOB = "Neko je u međuvremenu izmenio ovaj revers. Otvori ga ponovo i pokušaj još jednom.";

  function probni() {
    const KEY = "revers-proba-v2";
    const ja = { ime: "Probni korisnik", mejl: "" };
    let slusalac = () => {}, podaci;
    const zapis = (tip, napomena = "") => ({ t: new Date().toISOString(), tip, ko: ja.ime, napomena });
    try { podaci = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* nedostupno */ }
    if (!Array.isArray(podaci)) podaci = primeri();
    const snimi = () => {
      try { localStorage.setItem(KEY, JSON.stringify(podaci)); } catch (e) { /* ostaje u memoriji */ }
      slusalac(podaci.slice());
    };
    return {
      proba: true,
      start(cb) { cb({ korisnik: ja }); },
      prati(cb) { slusalac = cb; cb(podaci.slice()); },
      async novi(d) {
        const broj = podaci.reduce((m, r) => Math.max(m, r.broj), 0) + 1;
        podaci.push({ ...d, broj, status: "kreiran", istorija: [zapis("kreiran")] });
        snimi(); return broj;
      },
      async promeni(broj, verzija, tip, izmene, napomena) {
        const i = podaci.findIndex(r => r.broj === broj), r = podaci[i];
        if (!r || r.istorija.length !== verzija) throw new Error(SUKOB);
        podaci[i] = { ...r, ...(izmene || {}), status: window.STATUSI[tip] ? tip : r.status, istorija: [...r.istorija, zapis(tip, napomena)] };
        snimi();
      }
    };
  }

  function primeri() {
    const d = (n, h) => { const x = new Date(); x.setDate(x.getDate() - n); x.setHours(h, 15, 0, 0); return x; };
    const l = (n, h, tip) => ({ t: d(n, h).toISOString(), tip, ko: "Primer Serviser", napomena: "" });
    const r = (broj, dana, status, klijent, naziv, sn, opis, istorija) => ({
      broj, status, datum: d(dana, 9).toLocaleDateString("sv-SE"), klijent,
      stavke: [{ naziv, sn, kolicina: 1 }], opis, izdao: "Primer Serviser", odobrio: "", istorija
    });
    return [
      r(1, 75, "vracen", "Primer d.o.o.", "Mašina A (primer)", "SN-0001", "Redovan servis.", [l(75, 9, "kreiran"), l(74, 11, "poslat"), l(70, 14, "vracen")]),
      r(2, 4, "poslat", "Izmišljena Firma", "Mašina B (primer)", "SN-0002", "Čudan zvuk pri radu.", [l(4, 9, "kreiran"), l(3, 10, "poslat")]),
      r(3, 0, "kreiran", "Primer Trgovina", "Mašina C (primer)", "SN-0003", "Ne pali se.", [l(0, 9, "kreiran")])
    ];
  }

  function pravi() {
    const sb = window.supabase.createClient(window.SUPABASE.url, window.SUPABASE.kljuc);
    let ja = null, uid = null, slusalac = null, kanal = null, tajmer;
    const provera = ({ data, error }) => {
      if (!error) return data;
      // P0001 = naša poruka iz baze, već je na srpskom
      throw new Error(error.code === "P0001" ? error.message : navigator.onLine ? "Baza nije prihvatila zahtev. Pokušaj ponovo." : "Nema interneta. Pokušaj ponovo kad se vrati signal.");
    };
    async function ucitaj() {
      const svi = [];
      for (let od = 0; ; od += 500) {
        const deo = provera(await sb.from("reversi").select("broj,status,podaci,istorija(id,vreme,tip,ko,napomena)").order("broj", { ascending: false }).range(od, od + 499));
        svi.push(...deo);
        if (deo.length < 500) break;
      }
      return svi.map(r => ({
        ...r.podaci, broj: r.broj, status: r.status,
        istorija: r.istorija.sort((a, b) => a.id - b.id).map(z => ({ t: z.vreme, tip: z.tip, ko: z.ko, napomena: z.napomena }))
      }));
    }
    const osvezi = async () => { if (slusalac) { const s = slusalac, l = await ucitaj(); if (slusalac === s) s(l); } };
    const tiho = () => { clearTimeout(tajmer); tajmer = setTimeout(() => osvezi().catch(() => {}), 250); };
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tiho(); });
    addEventListener("online", tiho);
    const ugasi = () => { slusalac = null; if (kanal) sb.removeChannel(kanal); kanal = null; };
    return {
      proba: false,
      start(cb) {
        const obrada = async (dogadjaj, s) => {
          if (dogadjaj === "PASSWORD_RECOVERY") { uid = s.user.id; return cb({ korisnik: null, novaLozinka: true }); }
          if (!s) { uid = null; ugasi(); return cb({ korisnik: null }); }
          if (uid === s.user.id) return; // samo osvežen token
          uid = s.user.id;
          const { data, error } = await sb.from("korisnici").select("ime,promeni_lozinku").eq("uid", uid).maybeSingle();
          if (error) { uid = null; return cb({ korisnik: null, greska: "Ne mogu da proverim nalog. Proveri internet i otvori aplikaciju ponovo." }); }
          if (!data) { cb({ korisnik: null, greska: "Ovaj nalog nema pristup reversima." }); return sb.auth.signOut(); }
          if (data.promeni_lozinku) return cb({ korisnik: null, novaLozinka: true, prva: true });
          ja = { ime: data.ime, mejl: s.user.email };
          cb({ korisnik: ja });
        };
        // setTimeout: supabase-js ne dozvoljava nove pozive direktno iz ovog događaja
        sb.auth.onAuthStateChange((d, s) => { setTimeout(() => obrada(d, s), 0); });
      },
      async prijava(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; },
      async lozinka(m) { const { error } = await sb.auth.resetPasswordForEmail(m, { redirectTo: location.origin + location.pathname }); if (error) throw error; },
      async novaLozinka(password) {
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        provera(await sb.rpc("lozinka_promenjena"));
        location.replace(location.pathname);
      },
      async odjavi() { ugasi(); await sb.auth.signOut({ scope: "local" }); location.replace(location.pathname); },
      prati(cb, err) {
        slusalac = cb; osvezi().catch(err);
        kanal = sb.channel("istorija").on("postgres_changes", { event: "INSERT", schema: "public", table: "istorija" }, tiho).subscribe();
      },
      async novi(d) { const broj = provera(await sb.rpc("novi_revers", { p_podaci: d })); await osvezi().catch(() => {}); return broj; },
      async promeni(broj, verzija, tip, izmene, napomena) {
        provera(await sb.rpc("promeni_revers", { p_broj: broj, p_verzija: verzija, p_tip: tip, p_podaci: izmene || null, p_napomena: napomena || "" }));
        await osvezi().catch(() => {});
      }
    };
  }
  window.Store = window.SUPABASE ? pravi() : probni();
})();
