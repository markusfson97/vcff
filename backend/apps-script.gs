/**
 * VCFF – medlemsansökningar
 * Google Apps Script som:
 *   1. tar emot ansökan från hemsidan (efter att medlemmen betalat med Swish)
 *   2. sparar den som en rad i kalkylarket
 *   3. mejlar en bekräftelse till medlemmen ("inskickad, betald, under granskning")
 *   4. mejlar föreningen om den nya ansökan
 *   5. när kassören kryssar i "Betalning OK" → status "Medlem" + välkomstmejl till medlemmen
 *
 * Se INSTRUKTIONER.md för hur du sätter upp det (ca 10 minuter).
 */

// ===== INSTÄLLNINGAR =====
const FORENING_EPOST = "info@vcff.se";   // Föreningens e-post (får ansökningarna)
const FORENING_NAMN  = "VCFF – Värmdö Cykel och Freestyle Förening";
const BLAD           = "Ansökningar";
// =========================

const KOLUMNER = [
  "Inkommen", "Status", "Betalning OK", "Swish-meddelande", "Belopp",
  "Namn", "Personnummer (ÅÅÅÅMMDD)", "Kön", "Adress", "Postnummer", "Ort",
  "Mobil", "E-post", "Anhörig", "Mobil anhörig",
  "Datum underskrift", "Underskrift", "Målsman datum", "Målsman underskrift",
  "Godkänt villkor", "Välkomstmejl skickat",
];
const COL = Object.fromEntries(KOLUMNER.map((k, i) => [k, i + 1]));

/** Tar emot ansökan från hemsidan */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse(e.postData.contents);

    if (d.webbplats) return json({ ok: true }); // spam
    const krav = ["namn", "fodd", "adress", "postnummer", "ort", "mobil", "epost", "underskrift"];
    const saknas = krav.filter((k) => !String(d[k] || "").trim());
    if (saknas.length) return json({ ok: false, error: "Saknar: " + saknas.join(", ") });
    if (!/^\S+@\S+\.\S+$/.test(d.epost)) return json({ ok: false, error: "Ogiltig e-post" });

    const sheet = blad();
    sheet.appendRow([
      new Date(), "Under granskning", false, clean(d.referens), Number(d.belopp) || "",
      clean(d.namn), "'" + clean(d.fodd), clean(d.kon), clean(d.adress), "'" + clean(d.postnummer), clean(d.ort),
      tel(d.mobil), clean(d.epost), clean(d.anhorig_namn), tel(d.anhorig_mobil),
      clean(d.datum), clean(d.underskrift), clean(d.malsman_datum), clean(d.malsman_underskrift),
      d.godkand === "Ja" ? "Ja" : "Nej", "",
    ]);
    sheet.getRange(sheet.getLastRow(), COL["Betalning OK"]).insertCheckboxes();

    mejlaMedlemMottagen(d);
    mejlaForeningen(d);

    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: "Serverfel" });
  } finally {
    lock.releaseLock();
  }
}

/** Körs när någon ändrar i kalkylarket (installeras med installera()) */
function narNagotAndras(e) {
  const r = e.range;
  if (r.getSheet().getName() !== BLAD || r.getColumn() !== COL["Betalning OK"] || r.getRow() < 2) return;
  const sheet = r.getSheet();
  const row = r.getRow();
  const varden = sheet.getRange(row, 1, 1, KOLUMNER.length).getValues()[0];
  const get = (k) => varden[COL[k] - 1];

  if (r.getValue() === true) {
    sheet.getRange(row, COL["Status"]).setValue("Medlem");
    if (!get("Välkomstmejl skickat")) {
      mejlaValkommen(get("Namn"), get("E-post"));
      sheet.getRange(row, COL["Välkomstmejl skickat"]).setValue(new Date());
    }
  } else {
    sheet.getRange(row, COL["Status"]).setValue("Under granskning");
  }
}

/** KÖR DENNA EN GÅNG: skapar bladet och kopplar in kryssrutan */
function installera() {
  blad();
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("narNagotAndras").forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
}

// ---------- Mejl ----------

function mejlaMedlemMottagen(d) {
  const fornamn = clean(d.namn).split(" ")[0];
  MailApp.sendEmail({
    to: d.epost,
    replyTo: FORENING_EPOST,
    name: "VCFF",
    subject: "Din medlemsansökan till VCFF är mottagen",
    htmlBody: mall(`
      <p>Hej ${esc(fornamn)}!</p>
      <p>Tack för din ansökan till ${esc(FORENING_NAMN)}. Vi har tagit emot din ansökan och din betalning
         och den är nu <b>under granskning</b>.</p>
      <p>När vi har stämt av betalningen får du ett nytt mejl om att du är medlem och har tillgång till Stavsnäs Bikepark.</p>
      ${sammanfattning(d)}
      <p>Har du frågor? Svara på det här mejlet.</p>`),
  });
}

function mejlaForeningen(d) {
  MailApp.sendEmail({
    to: FORENING_EPOST,
    replyTo: d.epost,
    name: "VCFF hemsida",
    subject: `Ny medlemsansökan: ${clean(d.namn)} – kolla Swish "${clean(d.referens)}"`,
    htmlBody: mall(`
      <p><b>Ny medlemsansökan.</b> Medlemmen anger att ${esc(d.belopp)} kr är betalt med Swish.</p>
      <p>Leta efter meddelandet <b>"${esc(d.referens)}"</b> i Swish/banken och kryssa sedan i
         <b>Betalning OK</b> i kalkylarket. Då får medlemmen automatiskt ett välkomstmejl.</p>
      <p><a href="${SpreadsheetApp.getActive().getUrl()}">Öppna kalkylarket</a></p>
      ${sammanfattning(d)}`),
  });
}

function mejlaValkommen(namn, epost) {
  if (!epost) return;
  MailApp.sendEmail({
    to: epost,
    replyTo: FORENING_EPOST,
    name: "VCFF",
    subject: "Välkommen som medlem i VCFF!",
    htmlBody: mall(`
      <p>Hej ${esc(String(namn).split(" ")[0])}!</p>
      <p>Vi har tagit emot din betalning och du är nu <b>medlem i VCFF</b> för ${new Date().getFullYear()}.
         Du har tillgång till Stavsnäs Bikepark.</p>
      <p>Kom ihåg: <b>hjälmtvång</b>, kör på egen risk och ta hand om hoppen.</p>
      <p>Vi ses i parken!<br>VCFF</p>`),
  });
}

function sammanfattning(d) {
  const rader = [
    ["Namn", d.namn], ["Personnummer", d.fodd], ["Adress", `${d.adress}, ${d.postnummer} ${d.ort}`],
    ["Mobil", d.mobil], ["E-post", d.epost], ["Anhörig", [d.anhorig_namn, d.anhorig_mobil].filter(Boolean).join(", ")],
    ["Målsman", d.malsman_underskrift], ["Belopp", d.belopp + " kr"], ["Swish-meddelande", d.referens],
  ].filter(([, v]) => v && String(v).trim());
  return `<table style="border-collapse:collapse;font-size:14px;margin:16px 0">${rader
    .map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#666">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`)
    .join("")}</table>`;
}

function mall(inner) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;color:#111;line-height:1.5">
    <div style="font-weight:900;font-style:italic;font-size:26px;margin-bottom:16px">VCFF</div>${inner}
    <hr style="border:0;border-top:1px solid #ddd;margin:24px 0"><small style="color:#888">${esc(FORENING_NAMN)}</small></div>`;
}

// ---------- Hjälpfunktioner ----------

function blad() {
  const ss = SpreadsheetApp.getActive();
  let sheet = ss.getSheetByName(BLAD);
  if (!sheet) {
    sheet = ss.insertSheet(BLAD);
    sheet.appendRow(KOLUMNER);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KOLUMNER.length).setFontWeight("bold").setBackground("#111").setFontColor("#fff");
  }
  return sheet;
}

function clean(v) {
  // tar bort tecken som kan tolkas som formler i kalkylarket
  return String(v == null ? "" : v).trim().replace(/^[=+\-@]+/, "").slice(0, 300);
}

function tel(v) {
  // apostrof = spara som text, så att +46 och nollor behålls
  const t = String(v == null ? "" : v).trim().replace(/[^\d\s+\-]/g, "").slice(0, 20);
  return t ? "'" + t : "";
}

function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
