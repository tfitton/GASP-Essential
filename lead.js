/* GASP! Essential · lead form. Posts to /api/lead (Conversions API + email alert), fires the
   matching browser Lead event with the same event_id so Meta counts it once, then lets the visitor
   pick a time right here (/api/book, no second form). If the calendar isn't connected it links to the booking page. */
(() => {
  const form = document.querySelector("form.lead");
  if (!form) return;
  const t0 = performance.now();
  const msg = form.querySelector(".msg");
  const btn = form.querySelector('button[type="submit"]');
  const cookie = k => (document.cookie.match(new RegExp("(?:^|; )" + k + "=([^;]*)")) || [])[1] || "";
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const say = (t, err) => { msg.textContent = t; msg.classList.toggle("err", !!err); };
  const qs = new URLSearchParams(location.search);
  const fbc = cookie("_fbc") || (qs.get("fbclid") ? `fb.1.${Date.now()}.${qs.get("fbclid")}` : "");
  const QUALIFIED = ["10-25", "26-50"];
  const EMAIL = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  const event_id = uid(); // one id per form view, reused on retry so Meta never double counts (X's conversion_id too)
  // X event ids from Events Manager > Add event (install with pixel AND Conversion API, so both halves share the event); empty = not fired
  const X_LEAD = "", X_QUALIFIED = "";
  const twclid = qs.get("twclid") || cookie("gasp_twclid");
  const landed = form.dataset.page || "site";  // what the ad reports count, whichever way the form is used
  let page = landed;  // "book" while a visitor is booking a call from the concept page

  form.querySelectorAll("[required]").forEach(el => {
    el.setAttribute("aria-describedby", "lead-msg");
    el.addEventListener("input", () => el.removeAttribute("aria-invalid"));
    el.addEventListener("change", () => el.removeAttribute("aria-invalid"));
  });

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const openLink = booking => {
    const a = el("a", "btn"); a.href = booking; a.target = "_blank"; a.rel = "noopener";
    a.innerHTML = '<span class="t">Open the calendar</span><svg class="b" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';
    const c = el("div", "ctas"); c.appendChild(a); return c;
  };
  // times show in the visitor's own time zone, always labelled
  const zone = (() => { try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; new Intl.DateTimeFormat("en-US", { timeZone: z }); return z || "America/Chicago"; } catch (_) { return "America/Chicago"; } })();
  const TZ = { timeZone: zone };
  const dayKey = new Intl.DateTimeFormat("en-US", { ...TZ, weekday: "short", month: "short", day: "numeric" });
  const dayTab = new Intl.DateTimeFormat("en-US", { ...TZ, weekday: "short" });
  const dayNum = new Intl.DateTimeFormat("en-US", { ...TZ, day: "numeric" });
  const clock = new Intl.DateTimeFormat("en-US", { ...TZ, hour: "numeric", minute: "2-digit" });
  const tzOf = d => (new Intl.DateTimeFormat("en-US", { ...TZ, timeZoneName: "short" }).formatToParts(d).find(p => p.type === "timeZoneName") || {}).value || "";
  const when = d => `${dayKey.format(d)}, ${clock.format(d)}`;

  /* Open times: day selector (vanilla port of OriginKit "Shuttle segmented control": a glass block glides
     under the chosen day over a dot grid, 0.24 s on cubic-bezier(.35,.8,.5,1); equal-width days so the block
     moves on transform only) and a grid of open times. onPick(date) runs on a tap. */
  function openTimes(slots, onPick) {
    const wrap = el("div", "open-times");
    let picked = 0;
    const groups = new Map();
    for (const iso of slots) { const d = new Date(iso), k = dayKey.format(d); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d); }
    const days = [...groups.values()];
    const shuttle = el("div", "shuttle"); shuttle.setAttribute("role", "radiogroup"); shuttle.setAttribute("aria-label", "Day");
    shuttle.style.setProperty("--n", days.length);
    const blk = el("i", "blk"); blk.setAttribute("aria-hidden", "true"); shuttle.appendChild(blk);
    const times = el("div", "times");
    const note = el("p", "tz mono", `${zone === "America/Chicago" ? "Central time" : `Your time (${tzOf(days[0][0])})`} · 15 minutes`);
    const tabs = days.map((d, i) => {
      const b = el("button"); b.type = "button"; b.setAttribute("role", "radio");
      b.append(el("span", "", dayTab.format(d[0])), el("b", "", dayNum.format(d[0])));
      b.setAttribute("aria-label", dayKey.format(d[0]));
      b.addEventListener("click", () => choose(i));
      b.addEventListener("keydown", e => {
        const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: days.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault(); const k = (to + days.length) % days.length; choose(k); tabs[k].focus();
      });
      shuttle.appendChild(b); return b;
    });
    function choose(i) {
      tabs.forEach((t, k) => { t.setAttribute("aria-checked", String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      blk.style.transform = `translateX(${i * 100}%)`;
      times.replaceChildren(...days[i].map(d => {
        const b = el("button", +d === picked ? "on" : "", clock.format(d)); b.type = "button"; b.setAttribute("aria-label", `${when(d)} ${tzOf(d)}`);
        b.addEventListener("click", () => {
          picked = +d; times.querySelectorAll(".on").forEach(x => x.classList.remove("on")); b.classList.add("on");
          onPick(d);
        });
        return b;
      }));
    }
    wrap.append(shuttle, times, note);
    choose(0);
    return wrap;
  }

  async function reserve(token, d) {
    try {
      const r = await fetch("/api/book", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, slot: d.toISOString() }) });
      const k = await r.json().catch(() => ({}));
      return { ok: r.ok && k.ok, taken: r.status === 409, slots: k.slots || [] };
    } catch (_) { return { ok: false, slots: [] }; }
  }
  const conceptSent = f => [el("h3", "", "Got it."), el("p", "", `Your concept will come to ${f.email}. No call needed.`)];
  function booked(ok, f, d) {
    ok.replaceChildren(el("h3", "", "You're booked."), el("p", "booked mono", `${dayKey.format(d)} · ${clock.format(d)} ${tzOf(d)} · invite sent to ${f.email}`));
    if (page === "concept") ok.appendChild(el("p", "", "Your free concept is still coming too."));
    say(""); ok.focus();
  }

  /* Pick a time after the form is sent. One tap books it; after a free concept request, where the call is optional,
     a tap only selects and a button confirms. */
  function picker(ok, f, j) {
    const first = (f.name || "").trim().split(/\s+/)[0], optional = page === "concept";
    if (optional) ok.replaceChildren(...conceptSent(f), el("h4", "", "Want to talk it through? Grab 15 minutes."));
    else ok.replaceChildren(el("h3", "", `${first ? first + ", pick" : "Pick"} a time.`));
    const go = el("button", "btn confirm"); go.type = "button"; go.hidden = true;
    let at = null;
    async function book(d) {
      if (ok.dataset.busy) return; ok.dataset.busy = "1"; go.disabled = true; say("Booking…");
      const r = await reserve(j.book_token, d);
      delete ok.dataset.busy; go.disabled = false;
      if (r.ok) return booked(ok, f, d);
      if (r.taken && r.slots.length) { j.slots = r.slots; picker(ok, f, j); say("That time just went. Pick another.", true); ok.querySelector(".times button")?.focus(); return; }
      ok.querySelectorAll(".times .on").forEach(b => b.classList.remove("on")); go.hidden = true;
      say("That didn't book. Use the calendar instead.", true);
      if (j.booking_url && !ok.querySelector(".ctas")) ok.appendChild(openLink(j.booking_url));
    }
    go.addEventListener("click", () => at && book(at));
    ok.append(openTimes(j.slots, d => {
      if (ok.dataset.busy) return;
      if (!optional) return book(d);
      at = d; go.textContent = `Book ${when(d)}`; go.hidden = false; say("");
    }), go);
    if (j.booking_url) {
      const other = el("a", "other mono", "None of these work"); other.href = j.booking_url; other.target = "_blank"; other.rel = "noopener";
      ok.appendChild(other);
    }
  }

  /* "Rather talk?" on the free concept page turns the same form into a booking form: open times first, then name,
     email and company, one button. Sent as page "book", so someone who asked for a call never gets the no-call reply. */
  let chosen = null, openings = null;
  const callLinks = [...document.querySelectorAll("[data-call]")], swap = form.querySelector("[data-call]");
  if (swap) {
    const head = form.querySelector(".form-h"), label = btn.querySelector("span"), nos = form.querySelector(".nos");
    const was = [head, label, nos, swap].map(n => n.textContent);
    const loadTimes = () => (openings = openings || fetch("/api/book").then(r => r.json()).then(j => j.slots || []).catch(() => []));
    const callMode = async on => {
      form.classList.toggle("call", on); page = on ? "book" : form.dataset.page; chosen = null; say("");
      form.querySelector(".pick")?.remove();
      [head, label, nos, swap].forEach((n, i) => { n.textContent = on ? ["Pick a time to talk", "Book my call", "15 minutes. Free. The invite comes by email.", "Just send me the free concept"][i] : was[i]; });
      if (!on) return;
      const box = el("div", "pick"); box.appendChild(el("p", "tz", "Checking the calendar…")); swap.after(box);
      const slots = await loadTimes();
      if (!box.isConnected) return;
      if (slots.length) box.replaceChildren(openTimes(slots, d => { chosen = d; label.textContent = `Book ${when(d)}`; say(""); }));
      else { box.remove(); label.textContent = "Next: pick a time"; }
    };
    callLinks.forEach(a => a.addEventListener("click", e => {
      e.preventDefault();
      if (!form.classList.contains("done") && !btn.disabled) callMode(a !== swap || !form.classList.contains("call"));
      head.tabIndex = -1; head.focus({ preventScroll: true });
      form.scrollIntoView({ block: "start" });
    }));
    addEventListener("load", loadTimes);  // ready before anyone taps
  }

  const done = async (f, j) => {
    if (chosen) {  // the time was picked before the form was sent: book it now
      const at = chosen; say("Booking…"); j.booking_url = /^https:\/\//i.test(j.booking_url || "") ? j.booking_url : null;
      const r = j.book_token ? await reserve(j.book_token, at) : { ok: false, slots: [] };
      const ok = el("div", "ok"); ok.tabIndex = -1;
      form.classList.add("done"); form.prepend(ok);
      if (r.ok) return booked(ok, f, at);
      if (r.taken && r.slots.length) j.slots = r.slots;
      if (!j.book_token || !(j.slots || []).length) {
        ok.appendChild(el("h3", "", `${when(at)} didn't book.`)); ok.focus();
        if (j.booking_url) { ok.appendChild(openLink(j.booking_url)); say("Pick it on the calendar instead.", true); }
        else say("We have your details and will email you to set a time.", true);
        return;
      }
      picker(ok, f, j); ok.focus();
      say(r.taken ? "That time just went. Pick another." : "That didn't book. Try another time.", true);
      return;
    }
    form.classList.add("done"); say("");
    const ok = el("div", "ok"); ok.tabIndex = -1;  // #lead-msg is the live region; the picker would re-announce on every day change
    const booking = /^https:\/\//i.test(j.booking_url || "") ? j.booking_url : null;
    j.booking_url = booking;
    if (Array.isArray(j.slots) && j.slots.length && j.book_token) picker(ok, f, j);
    else if (page === "concept") {
      ok.setAttribute("role", "status"); ok.append(...conceptSent(f));
      if (booking) { const a = el("a", "other", "Rather talk? Book a 15-minute call"); a.href = booking; a.target = "_blank"; a.rel = "noopener"; ok.appendChild(a); }
    } else {
      const first = (f.name || "").trim().split(/\s+/)[0];
      ok.setAttribute("role", "status");
      ok.appendChild(el("h3", "", booking ? `${first ? first + ", pick" : "Pick"} a time.` : "Got it. I'll reply today."));
      if (booking) ok.appendChild(openLink(booking));
    }
    form.prepend(ok); ok.focus({ preventScroll: false });
  };

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (btn.disabled) return;
    const f = Object.fromEntries(new FormData(form));
    let bad = null;
    for (const el of form.querySelectorAll("[required]")) {
      const ok = el.type === "email" ? EMAIL.test(el.value.trim()) : !!el.value.trim();
      if (ok) el.removeAttribute("aria-invalid"); else el.setAttribute("aria-invalid", "true");
      if (!ok && !bad) bad = el;
    }
    if (bad) { bad.focus(); say("A couple of fields still need you.", true); return; }

    if (form.querySelector(".pick .times") && !chosen) { say("Pick a time first.", true); form.querySelector(".pick .times button").focus(); return; }

    btn.disabled = true; say("Sending…");
    let j;
    try {
      const r = await fetch("/api/lead", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, event_id, fbp: cookie("_fbp"), fbc, twclid, page, landed, url: location.href, t: Math.round(performance.now() - t0) })
      });
      j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || "send");
    } catch (err) {
      btn.disabled = false;
      say("That didn't go through. Email tyler.fitton@gaspessential.com and I'll " + (page === "concept" ? "start your concept." : "book you myself."), true);
      return;
    }
    // sent: everything below is presentation and tracking, never an error state
    try {
      if (window.fbq) {
        fbq("track", "Lead", { content_name: landed }, { eventID: event_id });
        if (QUALIFIED.includes(f.size)) fbq("trackCustom", "QualifiedLead", { content_name: landed }, { eventID: event_id + "-q" });
      }
    } catch (_) {}
    try { if (window.lintrk) lintrk("track", { conversion_id: 30134252 }); } catch (_) {}
    try {
      if (window.twq && X_LEAD) twq("event", X_LEAD, { conversion_id: event_id });
      if (window.twq && X_QUALIFIED && QUALIFIED.includes(f.size)) twq("event", X_QUALIFIED, { conversion_id: event_id + "-q" });
    } catch (_) {}
    done(f, j);
  });
})();
