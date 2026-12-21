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

  window.napraviPDF = async function (r) {
    await ucitaj();
    const { datum } = window.Format;
    const red = (a, b) => b ? [{ text: [{ text: a + ": ", color: "#555" }, b], margin: [0, 2, 0, 0] }] : [];
    const telo = [["Red.\nbroj", "NAZIV", "KOLIČINA", "SERIJSKI BROJ"].map((text, i) => ({ text, bold: true, alignment: "center", fontSize: i ? 10 : 8, margin: [0, i ? 5 : 0, 0, 0] }))];
    for (let i = 0; i < Math.max(13, r.stavke.length); i++) {
      const s = r.stavke[i];
      telo.push([
        { text: i + 1, alignment: "center", color: s ? "#000" : "#777", margin: [0, 3, 0, 0] },
        { text: s ? s.naziv : "", margin: [2, 3, 0, 3] },
        { text: s ? String(s.kolicina).replace(".", ",") : "", alignment: "center", fillColor: "#fffbd0", margin: [0, 3, 0, 0] },
        { text: s ? s.sn : "", margin: [2, 3, 0, 3] }
      ]);
    }
    const potpis = (ime, sta) => ({ alignment: "center", stack: [{ text: ime || " " }, { text: "................................", color: "#666" }, sta] });
    const def = {
      pageSize: "A4", pageMargins: [42, 40, 42, 40],
      info: { title: "Revers br. " + r.broj },
      defaultStyle: { fontSize: 10.5 },
      content: [
        { columns: [{ text: window.FIRMA.naziv, bold: true }, { text: "Datum: " + datum(r.datum), alignment: "right" }] },
        { text: "REVERS Br. " + r.broj, fontSize: 21, bold: true, margin: [0, 10, 0, 12] },
        { text: ["Potvrđujem da sam od ", { text: r.klijent, bold: true }, " primio na servis za ", { text: window.FIRMA.servis, bold: true }, " sledeće:"], lineHeight: 1.3 },
        { margin: [0, 2, 0, 8], fontSize: 9.5, stack: red("Kontakt", [r.kontakt, r.telefon, r.email].filter(Boolean).join(", ")) },
        { table: { headerRows: 1, dontBreakRows: true, widths: [28, "*", 60, 150], heights: i => i ? 21 : 26, body: telo }, layout: { hLineColor: () => "#777", vLineColor: () => "#777", hLineWidth: () => .6, vLineWidth: () => .6 } },
        { margin: [0, 8, 0, 0], stack: red("Opis kvara / napomena", r.opis) },
        { unbreakable: true, margin: [0, 38, 0, 0], columns: [potpis(r.izdao, "izdao"), potpis(r.odobrio, "odobrio"), potpis(r.primio, "primio")] }
      ]
    };
    const blob = await new Promise((ok, ne) => { try { pdfMake.createPdf(def).getBlob(ok); } catch (e) { ne(e); } });
    return new File([blob], "Revers-" + r.broj + ".pdf", { type: "application/pdf" });
  };
})();
