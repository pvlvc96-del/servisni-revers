// PODEŠAVANJA APLIKACIJE
// Veza sa Supabase bazom. Ovde ide SAMO "publishable" ključ, NIKAD "secret" / "service_role".
window.SUPABASE = { url: "https://wdfnistefesobtutrjse.supabase.co", kljuc: "sb_publishable_h288s-iDzCQHPg9DHOVJpw_i-vNlchV" };

window.FIRMA = {
  naziv: "Master Team doo",
  servis: "servisni centar Master Team doo"
};

// Tekst na ekranu može da se menja; reč levo od dvotačke ne diraj
window.STATUSI = {
  kreiran: "kreiran",
  poslat: "poslat",
  vracen: "vraćen",
  storniran: "storniran"
};

// Tekst koji se kopira i nalepi u mejl klijentu
window.SABLONI = {
  poslat: "Poštovani,\n\nobaveštavamo Vas da smo preuzeli mašinu na servis u servisnom centru kompanije Master Team doo, u prilogu je revers.",
  vracen: "Poštovani,\n\nobaveštavamo Vas da će mašina danas biti vraćena na lokaciju."
};