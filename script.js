/* ==========================================================
   INSTÄLLNINGAR – ändra här till föreningens riktiga uppgifter
   ========================================================== */
const CONFIG = {
  pris: 250,                          // Medlemsavgift kr/kalenderår
  swishNummer: "123 456 78 90",       // Föreningens Swish-nummer
  bankgiro: "123-4567",               // Föreningens bankgiro (alternativ betalning)
  epost: "info@vcff.se",
  webb: "www.vcff.se",

  // Adressen till Google Apps Script-webbappen (se INSTRUKTIONER.md).
  // Ser ut ungefär så här: "https://script.google.com/macros/s/AKfy.../exec"
  // Lämnas den tom öppnas istället ett färdigskrivet mejl till föreningen.
  formEndpoint: "",
};
/* ========================================================== */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const kr = (n) => `${n} kr`;
const STORE_KEY = "vcff-ansokan";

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

// Dagens datum i lokal tid (inte UTC)
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const form = $("#memberForm");
form.datum.value = localToday();

// Ålder från ÅÅÅÅMMDD – null om datumet inte finns eller ligger i framtiden
function age(yyyymmdd) {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(yyyymmdd);
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const birth = new Date(y, mo - 1, d);
  if (birth.getFullYear() !== y || birth.getMonth() !== mo - 1 || birth.getDate() !== d) return null;
  const t = new Date();
  if (birth > t) return null;
  let a = t.getFullYear() - y;
  if (t < new Date(t.getFullYear(), mo - 1, d)) a--;
  return a > 110 ? null : a;
}

// Målsmans underskrift krävs om medlemmen är under 18
function updateGuardian() {
  const val = form.fodd.value.trim();
  const a = age(val);
  form.fodd.setCustomValidity(val && a === null ? "Ogiltigt datum" : "");
  const minor = a !== null && a < 18;
  $$("[data-guardian]").forEach((i) => (i.required = minor));
  $("#guardianLabel").innerHTML = minor
    ? 'Målsmans underskrift (om medlem är under 18år) <i style="color:var(--red);font-style:normal">*</i>'
    : "Målsmans underskrift (om medlem är under 18år)";
  if (minor && !form.malsman_datum.value) form.malsman_datum.value = localToday();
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

/* ---------- Steg & sparat läge ---------- */
let step = 1;
let ref = "";
let data = {};

function save() {
  try { sessionStorage.setItem(STORE_KEY, JSON.stringify({ step, ref, data })); } catch {}
}
function clearSaved() {
  try { sessionStorage.removeItem(STORE_KEY); } catch {}
}

function show(n, scroll = true) {
  step = n;
  form.hidden = n !== 1;
  $("#paymentStep").hidden = n !== 2;
  $("#doneStep").hidden = n !== 3;
  save();
  if (scroll) $("#ansokan").scrollIntoView({ behavior: "smooth" });
}

function resetForm() {
  form.reset();
  form.classList.remove("was-validated");
  form.datum.value = localToday();
  updateGuardian();
  data = {}; ref = "";
  $("#paidCheck").checked = false;
  $("#paidBtn").disabled = true;
  clearSaved();
}

// Alla "Bli medlem"-länkar tar en tillbaka till formuläret
$$('a[href="#ansokan"]').forEach((a) =>
  a.addEventListener("click", () => {
    if (step === 3) resetForm();
    if (step !== 1) show(1, false);
  })
);

/* ---------- Steg 1 → 2 ---------- */
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const err = $("#formError");
  err.hidden = true;
  form.classList.add("was-validated");
  updateGuardian();

  if (!form.checkValidity()) {
    const first = form.querySelector(":invalid");
    err.textContent = first === form.fodd && form.fodd.value
      ? "Personnumret ska vara ett riktigt födelsedatum, ÅÅÅÅMMDD, t.ex. 20100415."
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
  data.belopp = CONFIG.pris;
  data.referens = ref;

  showPayment();
  show(2);
});

function showPayment() {
  const nr = CONFIG.swishNummer.replace(/\D/g, "");
  $("#paySwish").textContent = CONFIG.swishNummer;
  $("#payAmount").textContent = $("#payAmount2").textContent = $("#payAmount3").textContent = kr(CONFIG.pris);
  $("#payRef").textContent = $("#payRef2").textContent = ref;
  $("#payBankgiro").textContent = CONFIG.bankgiro;

  // Swish QR (format: C<nummer>;<belopp>;<meddelande>;<låsta fält>)
  const qr = $("#qrcode");
  qr.innerHTML = "";
  if (window.QRCode) new QRCode(qr, { text: `C${nr};${CONFIG.pris};${ref};7`, width: 160, height: 160, correctLevel: QRCode.CorrectLevel.M });

  // Öppnar Swish-appen med förifyllda uppgifter (mobil)
  const payload = { version: 1, payee: { value: nr }, amount: { value: CONFIG.pris }, message: { value: ref, editable: false } };
  $("#swishLink").href = `swish://payment?data=${encodeURIComponent(JSON.stringify(payload))}`;
}

$("#backBtn").addEventListener("click", () => show(1));
$("#paidCheck").addEventListener("change", (e) => ($("#paidBtn").disabled = !e.target.checked));

/* ---------- Steg 2 → 3: skicka ansökan först när man betalat ---------- */
$("#paidBtn").addEventListener("click", async () => {
  const btn = $("#paidBtn");
  const err = $("#payError");
  err.hidden = true;
  btn.disabled = true;
  btn.textContent = "Skickar ansökan…";
  try {
    await send({ ...data, betald_enligt_medlem: "Ja" });
    $("#doneName").textContent = data.namn.split(" ")[0];
    $("#doneEmail").textContent = data.epost;
    $("#doneRef").textContent = ref;
    show(3);
  } catch {
    err.textContent = `Ansökan kunde inte skickas. Kontrollera internet och försök igen, eller mejla ${CONFIG.epost}.`;
    err.hidden = false;
    btn.disabled = false;
  } finally {
    btn.textContent = "Jag har betalat – skicka ansökan";
  }
});

$("#newBtn").addEventListener("click", () => { resetForm(); show(1); });

async function send(d) {
  if (d.webbplats) return; // spam-robot – låtsas att det gick bra
  if (CONFIG.formEndpoint) {
    // text/plain undviker CORS-förfrågan som Google Apps Script inte hanterar
    const res = await fetch(CONFIG.formEndpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(d),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.ok === false) throw new Error(json.error || "send failed");
    return;
  }
  // Reserv utan backend: färdigskrivet mejl som medlemmen själv skickar
  const body = Object.entries(d).filter(([k, v]) => v !== "" && k !== "webbplats").map(([k, v]) => `${k}: ${v}`).join("\n");
  location.href = `mailto:${CONFIG.epost}?subject=${encodeURIComponent("Medlemsansökan " + d.namn)}&body=${encodeURIComponent(body)}`;
}

/* ---------- Återställ läge (t.ex. när man kommer tillbaka från Swish-appen) ---------- */
try {
  const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || "null");
  if (saved && saved.step > 1 && saved.data) {
    ({ ref, data } = saved);
    Object.entries(data).forEach(([k, v]) => {
      const el = form.elements[k];
      if (!el) return;
      if (el instanceof RadioNodeList) { const r = [...el].find((x) => x.value === v); if (r) r.checked = true; }
      else if (el.type === "checkbox") el.checked = v === "on" || v === "Ja";
      else el.value = v;
    });
    updateGuardian();
    if (saved.step === 2) { showPayment(); show(2, false); }
    if (saved.step === 3) {
      $("#doneName").textContent = data.namn.split(" ")[0];
      $("#doneEmail").textContent = data.epost;
      $("#doneRef").textContent = ref;
      show(3, false);
    }
  }
} catch {}
