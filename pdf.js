// PDF po uzoru na papirni obrazac "REVERS"
(function () {
  "use strict";
  let ucitano;
  const skripta = src => new Promise((ok, ne) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = () => ne(new Error("PDF modul nije učitan. Proveri internet."));
    document.head.append(s);
  });
  const ucitaj = () => ucitano || (ucitano = skripta("vendor/pdfmake.min.js").then(() => skripta("vendor/vfs_fonts.js")).catch(e => { ucitano = null; throw e; }));

  let logo;
  const ucitajLogo = () => logo || (logo = fetch("logo.png").then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => new Promise((ok, ne) => {
    const c = new FileReader(); c.onload = () => ok(c.result); c.onerror = ne; c.readAsDataURL(b);
  })).catch(() => { logo = null; return null; })); // bez logoa se ispisuje naziv firme

  window.napraviPDF = async function (r) {
    await ucitaj();
    const slika = await ucitajLogo();
    const { datum } = window.Format;
    const red = (a, b) => b ? [{ text: [{ text: a + ": ", color: "#555" }, b], margin: [0, 2, 0, 0] }] : [];
    const telo = [["Red.\nbroj", "NAZIV", "KOLIČINA", "SERIJSKI BROJ", "INV. BROJ"].map((text, i) => ({ text, bold: true, alignment: "center", fontSize: i ? 10 : 8, margin: [0, i ? 5 : 0, 0, 0] }))];
    for (let i = 0; i < Math.max(13, r.stavke.length); i++) {
      const s = r.stavke[i];
      telo.push([
        { text: i + 1, alignment: "center", color: s ? "#000" : "#777", margin: [0, 3, 0, 0] },
        { text: s ? s.naziv : "", margin: [2, 3, 0, 3] },
        { text: s ? String(s.kolicina).replace(".", ",") : "", alignment: "center", fillColor: "#fffbd0", margin: [0, 3, 0, 0] },
        { text: s ? s.sn : "", margin: [2, 3, 0, 3] },
        { text: s ? s.inv || "" : "", margin: [2, 3, 0, 3] }
      ]);
    }
    const potpis = (ime, sta) => ({ alignment: "center", stack: [{ text: ime || " " }, { text: "................................", color: "#666" }, sta] });
    const def = {
      pageSize: "A4", pageMargins: [42, 40, 42, 40],
      info: { title: "Revers br. " + r.broj },
      defaultStyle: { fontSize: 10.5 },
      content: [
        { columns: [slika ? { image: slika, width: 118 } : { text: window.FIRMA.naziv, bold: true, fontSize: 14 },
          { alignment: "right", stack: [{ text: "REVERS Br. " + r.broj, fontSize: 21, bold: true }, { text: "Datum: " + datum(r.datum), margin: [0, 2, 0, 0] }] }] },
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: 511, y2: 0, lineWidth: 1.5, lineColor: "#b81c2e" }], margin: [0, 10, 0, 14] },
        { text: ["Potvrđujem da sam od ", { text: r.klijent, bold: true }, " primio na servis za ", { text: window.FIRMA.servis, bold: true }, " sledeće:"], lineHeight: 1.3, margin: [0, 0, 0, r.telefon ? 2 : 8] },
        ...(r.telefon ? [{ text: [{ text: "Kontakt telefon: ", color: "#555" }, r.telefon], margin: [0, 0, 0, 8] }] : []),
        { table: { headerRows: 1, dontBreakRows: true, widths: [28, "*", 56, 110, 90], heights: i => i ? 21 : 26, body: telo }, layout: { hLineColor: () => "#777", vLineColor: () => "#777", hLineWidth: () => .6, vLineWidth: () => .6 } },
        { margin: [0, 8, 0, 0], stack: red("Opis kvara / napomena", r.opis) },
        { unbreakable: true, margin: [0, 75, 0, 0], columns: [potpis(r.izdao, "izdao"), potpis(r.odobrio, "odobrio"), potpis("", "primio (potpis i pečat)")] }
      ]
    };
    const blob = await new Promise((ok, ne) => { try { pdfMake.createPdf(def).getBlob(ok); } catch (e) { ne(e); } });
    // znakovi koje Windows ne dozvoljava u nazivu fajla se izbacuju
    const ime = r.klijent.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/\.+$/, "").slice(0, 100) || "br. " + r.broj;
    return new File([blob], "revers - " + ime + ".pdf", { type: "application/pdf" });
  };
})();
