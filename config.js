// PODEŠAVANJA APLIKACIJE
// Dok je SUPABASE = null, aplikacija radi u PROBNOM režimu:
// podaci ostaju samo na tom uređaju.
// Za pravi rad zameni null podacima iz Supabase projekta (vidi UPUTSTVO.md):
//
// window.SUPABASE = { url: "https://xxxx.supabase.co", kljuc: "sb_publishable_..." };
//
// Ovde ide SAMO "publishable" (ili "anon") ključ. NIKAD "secret" / "service_role".
window.SUPABASE = null;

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
