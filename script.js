/* ==========================================================
   INSTÄLLNINGAR – ändra här till föreningens riktiga uppgifter
   ========================================================== */
const CONFIG = {
  pris: 250,                          // Medlemsavgift kr/kalenderår
  swishNummer: "123 456 78 90",       // Föreningens Swish-nummer
  bankgiro: "123-4567",               // Föreningens bankgiro (alternativ betalning)
  epost: "info@vcff.se",
  webb: "www.vcff.se",

  // Vart ansökningarna skickas. Skapa ett gratis formulär på https://formspree.io
  // och klistra in adressen här, t.ex. "https://formspree.io/f/abcdwxyz".
  // Lämnas den tom öppnas istället ett färdigskrivet mejl till föreningen.
  formEndpoint: "",
};
/* ========================================================== */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const kr = (n) => `${n} kr`;

// Statiska uppgifter
$$(".js-price").forEach((el) => (el.textContent = CONFIG.pris));
$("#contactEmail").textContent = CONFIG.epost;
$("#contactEmail").href = `mailto:${CONFIG.epost}`;
$("#contactWeb").textContent = CONFIG.webb;
$("#contactWeb").href = `https://${CONFIG.webb}`;

// Mobilmeny
const toggle = $(".nav__toggle");
const links = $(".nav__links");
toggle.addEventListener("click", () => toggle.setAttribute("aria-expanded", links.classList.toggle("is-open")));
$$(".nav__links a").forEach((a) => a.addEventListener("click", () => links.classList.remove("is-open")));

// Formulär
const form = $("#memberForm");
const today = new Date().toISOString().slice(0, 10);
form.datum.value = today;

function age(yyyymmdd) {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(yyyymmdd);
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const t = new Date();
  let a = t.getFullYear() - y;
  if (t < new Date(t.getFullYear(), mo - 1, d)) a--;
  return a;
}

// Målsmans underskrift krävs om medlemmen är under 18
function updateGuardian() {
  const a = age(form.fodd.value.trim());
  const minor = a !== null && a < 18;
  $$("[data-guardian]").forEach((i) => (i.required = minor));
  $("#guardianLabel").innerHTML = minor
    ? 'Målsmans underskrift (om medlem är under 18år) <i style="color:var(--red);font-style:normal">*</i>'
    : "Målsmans underskrift (om medlem är under 18år)";
  if (minor && !form.malsman_datum.value) form.malsman_datum.value = today;
}
form.fodd.addEventListener("input", updateGuardian);

// "Läs här": scrolla till reglerna och markera båda korten
$("#readHere").addEventListener("click", (e) => {
  e.preventDefault();
  $("#regler").scrollIntoView({ behavior: "smooth", block: "start" });
  ["#regler", "#forsakring"].forEach((id) => {
    const el = $(id);
    el.classList.remove("is-highlight");
    void el.offsetWidth;
    el.classList.add("is-highlight");
  });
});

// Steg
function show(step) {
  form.hidden = step !== 1;
  $("#paymentStep").hidden = step !== 2;
  $("#doneStep").hidden = step !== 3;
  $("#ansokan").scrollIntoView({ behavior: "smooth" });
}

let ref = "";
let data = {};

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("#formError");
  err.hidden = true;
  form.classList.add("was-validated");
  updateGuardian();

  if (!form.checkValidity()) {
    const first = form.querySelector(":invalid");
    err.textContent = first === form.fodd && form.fodd.value
      ? "Skriv födelsedatum som ÅÅÅÅMMDD, t.ex. 20100415."
      : first?.dataset.guardian !== undefined
        ? "Medlemmen är under 18 år – målsman behöver skriva under."
        : "Fyll i alla obligatoriska fält (*) och kryssa i rutan längst ner.";
    err.hidden = false;
    first?.focus();
    return;
  }

  // Swish-meddelande: namn + personnummer (Swish tillåter max 50 tecken)
  const namn = form.namn.value.trim().replace(/\s+/g, " ").replace(/[^\p{L}\p{N} \-]/gu, "");
  const fodd = form.fodd.value.trim();
  ref = `${namn.slice(0, 50 - fodd.length - 1)} ${fodd}`;
  data = Object.fromEntries(new FormData(form));
  data.godkand = "Ja";
  data.belopp = kr(CONFIG.pris);
  data.referens = ref;

  const btn = form.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = "Skickar…";
  try {
    await send(data);
    showPayment();
    show(2);
  } catch {
    err.textContent = `Något gick fel. Försök igen eller mejla ${CONFIG.epost}.`;
    err.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = "Skicka in ansökan";
  }
});

async function send(d) {
  if (CONFIG.formEndpoint) {
    const res = await fetch(CONFIG.formEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ ...d, _subject: `Medlemsansökan: ${d.namn}` }),
    });
    if (!res.ok) throw new Error();
    return;
  }
  const body = Object.entries(d).filter(([, v]) => v !== "").map(([k, v]) => `${k}: ${v}`).join("\n");
  window.open(`mailto:${CONFIG.epost}?subject=${encodeURIComponent("Medlemsansökan " + d.namn)}&body=${encodeURIComponent(body)}`, "_blank");
}

function showPayment() {
  const nr = CONFIG.swishNummer.replace(/\D/g, "");
  $("#paySwish").textContent = CONFIG.swishNummer;
  $("#payAmount").textContent = $("#payAmount2").textContent = kr(CONFIG.pris);
  $("#payRef").textContent = $("#payRef2").textContent = ref;
  $("#payBankgiro").textContent = CONFIG.bankgiro;

  // Swish QR (format: C<nummer>;<belopp>;<meddelande>;<låsta fält>)
  const qr = $("#qrcode");
  qr.innerHTML = "";
  if (window.QRCode) new QRCode(qr, { text: `C${nr};${CONFIG.pris};${ref};7`, width: 160, height: 160, correctLevel: QRCode.CorrectLevel.M });

  // Öppnar Swish-appen med förifyllda uppgifter på mobilen
  const payload = { version: 1, payee: { value: nr }, amount: { value: CONFIG.pris }, message: { value: ref, editable: false } };
  $("#swishLink").href = `swish://payment?data=${encodeURIComponent(JSON.stringify(payload))}`;
}

$("#backBtn").addEventListener("click", () => show(1));
$("#paidBtn").addEventListener("click", () => {
  $("#doneName").textContent = data.namn.split(" ")[0];
  $("#doneRef").textContent = ref;
  show(3);
});
