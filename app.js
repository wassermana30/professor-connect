/* Professor Connect — UI. All data lives in this browser's localStorage. */
(function () {
  var KEY = "professorConnect.v1";
  var state = load();
  var tab = "today";
  var view = document.getElementById("view");
  var modal = document.getElementById("modal");
  var sheet = document.getElementById("sheet");

  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d && d.profs) return d; } catch (e) {}
    return { student: {}, profs: [] };
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
  function today() { return PC.todayStr(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function uid() { return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function byId(id) { return state.profs.filter(function (p) { return p.id === id; })[0]; }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function toast(msg) { var t = document.getElementById("toast"); t.textContent = msg; t.classList.remove("hidden"); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.add("hidden"); }, 2600); }

  /* ---------- tabs ---------- */
  document.getElementById("tabs").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-tab]"); if (!b) return; go(b.getAttribute("data-tab"));
  });
  function go(t) {
    tab = t;
    Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === t); });
    render();
  }
  function render() {
    ({ today: renderToday, profs: renderProfs, me: renderMe, templates: renderTemplates, backup: renderBackup })[tab]();
    var n = PC.dueList(state.profs, today()).filter(function (x) { return x.due.days <= 0; }).length;
    document.title = (n ? "(" + n + ") " : "") + "Professor Connect";
  }

  /* ---------- Reminders tab ---------- */
  function dueLabel(d) {
    if (d.status === "overdue") return "Overdue by " + (-d.days) + " day" + (d.days === -1 ? "" : "s");
    if (d.status === "today") return "Due today";
    return "Due in " + d.days + " day" + (d.days === 1 ? "" : "s") + " · " + PC.pretty(d.date);
  }
  function renderToday() {
    var s = state.student;
    var h = "<h2>Who to email</h2><p class='sub'>Each professor gets a reminder on a schedule. Open a draft, fill in any highlighted blanks, send it, then click <b>Mark as sent</b> to reset the timer.</p>";
    if (!s.name) h += "<div class='tip'>Start with <a href='#' data-go='me'>About me</a> so drafts can include your name, year, and news. Takes 2 minutes.</div>";
    if (!state.profs.length) {
      h += "<div class='card empty'><p>No professors yet.</p><p><button class='btn primary' data-act='add'>Add a professor</button> <button class='btn' data-act='sample'>Try it with sample data</button></p></div>";
      view.innerHTML = h; return;
    }
    var list = PC.dueList(state.profs, today());
    var groups = [["Due now", list.filter(function (x) { return x.due.days <= 0; })],
                  ["Coming up this week", list.filter(function (x) { return x.due.days > 0 && x.due.days <= 7; })],
                  ["Later", list.filter(function (x) { return x.due.days > 7; })]];
    groups.forEach(function (g) {
      if (!g[1].length) return;
      h += "<h3>" + g[0] + " (" + g[1].length + ")</h3>";
      g[1].forEach(function (x) {
        var p = x.p, sug = PC.suggest(p, s, today());
        h += "<div class='card'><div class='row'><div class='grow'>" +
          "<div class='name'>" + esc(p.name || "(no name)") + " " + (p.sample ? "<span class='pill sample'>SAMPLE</span>" : "") + "</div>" +
          "<div><span class='pill " + x.due.status + "'>" + esc(dueLabel(x.due)) + "</span><span class='pill'>" + esc(PC.REL[p.relationship] ? PC.REL[p.relationship].short : "") + "</span>" + (p.course ? "<span class='pill'>" + esc(p.course) + "</span>" : "") + "</div>" +
          "<div class='why'>Suggested: <b>" + esc(PC.TBYID[sug.id].label) + "</b>. " + esc(sug.why) + "</div></div>" +
          "<div class='row'><button class='btn primary' data-act='draft' data-id='" + esc(p.id) + "'>Open draft</button>" +
          (x.due.days <= 0 ? "<button class='btn small' data-act='snooze' data-id='" + esc(p.id) + "'>Snooze 7 days</button>" : "") + "</div></div></div>";
      });
    });
    view.innerHTML = h;
  }

  /* ---------- Professors tab ---------- */
  function renderProfs() {
    var h = "<div class='row'><div class='grow'><h2>Professors</h2><p class='sub'>The more specific you are here, the less you'll have to fill in on each draft.</p></div><button class='btn primary' data-act='add'>+ Add professor</button></div>";
    if (!state.profs.length) h += "<div class='card empty'>No professors yet. <button class='btn' data-act='sample'>Load sample data</button></div>";
    var hasSample = state.profs.some(function (p) { return p.sample; });
    if (hasSample) h += "<div class='tip'>Sample professors are marked SAMPLE. <button class='btn small' data-act='clear-sample'>Remove sample data</button></div>";
    state.profs.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }).forEach(function (p) {
      var c = PC.coach(p, state.student, today()), d = PC.nextDue(p, today());
      h += "<div class='card'><div class='row'><div class='grow'><div class='name'>" + esc(p.name || "(no name)") + " " + (p.sample ? "<span class='pill sample'>SAMPLE</span>" : "") + "</div>" +
        "<div class='why'>" + esc([p.department, p.course, p.email].filter(Boolean).join(" · ")) + "</div>" +
        "<div><span class='pill'>" + esc(PC.REL[p.relationship] ? PC.REL[p.relationship].short : "") + "</span><span class='pill'>Every " + PC.cadenceOf(p) + " days</span><span class='pill " + d.status + "'>" + esc(dueLabel(d)) + "</span></div>" +
        "<div class='why'>Profile detail <span class='meter'><i style='width:" + c.score + "%'></i></span> " + c.score + "%" +
        (c.coreMissing.length ? " · add: " + esc(c.coreMissing.map(function (k) { return labelFor(k); }).join(", ")) : "") + "</div>" +
        ((p.history || []).length ? "<ul class='hist'>" + p.history.slice(-3).reverse().map(function (hh) { return "<li>" + esc(PC.pretty(hh.date)) + " · " + esc(PC.TBYID[hh.type] ? PC.TBYID[hh.type].label : hh.type === "meeting" ? "Met in person" : hh.type === "reply" ? "They replied" : hh.type) + (hh.note ? " · " + esc(hh.note) : "") + "</li>"; }).join("") + "</ul>" : "") +
        "</div><div class='row'><button class='btn primary small' data-act='draft' data-id='" + esc(p.id) + "'>Draft email</button>" +
        "<button class='btn small' data-act='log' data-id='" + esc(p.id) + "'>Log meeting / reply</button>" +
        "<button class='btn small' data-act='edit' data-id='" + esc(p.id) + "'>Edit</button></div></div></div>";
    });
    view.innerHTML = h;
  }
  function labelFor(k) { return { research: "their research", hook: "what interests you", email: "email", course: "class", memory: "a class memory" }[k] || k; }

  /* ---------- professor form ---------- */
  var PF = [
    ["name", "Full name", "As it appears on the faculty page.", "text", "Jane Rivera"],
    ["title", "How to address them", "Use 'Professor' unless they've told you otherwise. Some prefer 'Dr.'", "select:Professor|Dr.|Dean|Mr.|Ms."],
    ["email", "Email", "", "email", "rivera@school.edu"],
    ["department", "Department", "", "text", "Economics"],
    ["relationship", "Relationship", "Sets how often you're reminded. New: every 21 days, current: 30, former: 60. Change it below if you want.", "rel"],
    ["inClassNow", "I'm taking (or about to take) their class", "", "check"],
    ["goal", "What you hope this relationship becomes", "Helps you decide which emails to send. A recommendation letter only works if you've stayed in touch first.", "goal"],
    ["course", "Class with them", "Course name or code.", "text", "ECON 101"],
    ["term", "When", "", "text", "Fall 2025"],
    ["memory", "One specific memory from their class", "Write it as a full sentence. This is the single most important field: it's what makes a draft sound like you and not a template.", "area", "Your lecture on why hospitals price the same procedure differently changed how I think about healthcare."],
    ["research", "What they research or teach", "A short phrase. Check their faculty page.", "text", "health economics"],
    ["hook", "What specifically interests you about their work", "One sentence. Used in the first introduction email.", "area", "I read your paper on rural hospital closures and was surprised by how far patients travel for basic care."],
    ["takeaway", "What they told you last time you talked", "Short phrase that fits after 'I especially appreciated…'", "text", "your suggestion to look into the summer research program"],
    ["theirNews", "Their recent news (optional)", "A new paper, award, or book. Fits after 'I just saw…'. Clear it once you've congratulated them.", "text", "your new paper on rural healthcare access"],
    ["personal", "Private notes (never put in emails)", "Kids' names, hobbies, things to remember.", "area", ""],
    ["lastContact", "Last time you emailed or talked", "Leave blank if you've never reached out. The reminder schedule counts from this date.", "date"],
    ["cadence", "Remind me every ___ days", "Leave blank for the default.", "number"]
  ];
  function fieldHTML(f, v) {
    var id = "f_" + f[0], ph = f[4] ? " placeholder='e.g. " + esc(f[4]) + "'" : "", inp;
    if (f[3] === "area") inp = "<textarea id='" + id + "' rows='3'" + ph + ">" + esc(v) + "</textarea>";
    else if (f[3] === "check") return "<label class='f'><input type='checkbox' id='" + id + "'" + (v ? " checked" : "") + "> " + esc(f[1]) + "</label>";
    else if (f[3] === "rel") inp = "<select id='" + id + "'>" + Object.keys(PC.REL).map(function (k) { return "<option value='" + k + "'" + (v === k ? " selected" : "") + ">" + esc(PC.REL[k].label) + "</option>"; }).join("") + "</select>";
    else if (f[3] === "goal") inp = "<select id='" + id + "'>" + Object.keys(PC.GOALS).map(function (k) { return "<option value='" + k + "'" + (v === k ? " selected" : "") + ">" + esc(PC.GOALS[k]) + "</option>"; }).join("") + "</select>";
    else if (f[3].indexOf("select:") === 0) inp = "<select id='" + id + "'>" + f[3].slice(7).split("|").map(function (o) { return "<option" + (v === o ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>";
    else inp = "<input type='" + f[3] + "' id='" + id + "' value='" + esc(v) + "'" + ph + (f[3] === "number" ? " min='1' max='365'" : "") + ">";
    return "<label class='f'><span>" + esc(f[1]) + "</span>" + (f[2] ? "<small>" + esc(f[2]) + "</small>" : "") + inp + "</label>";
  }
  function openForm(id) {
    var p = id ? byId(id) : { relationship: "former", goal: "stay", title: "Professor" };
    var h = "<h2>" + (id ? "Edit " + esc(p.name) : "Add a professor") + "</h2>" +
      "<div class='tip'><b>Shortcut:</b> paste anything you have about them (their email signature, faculty-page bio, a syllabus header) and click <b>Interpret</b>. It fills in what it can recognize; you check it.</div>" +
      "<textarea id='paste' rows='3' placeholder='e.g. Dr. Jane Rivera, Department of Economics, rivera@school.edu. Her research focuses on health economics. ECON 101, Fall 2025'></textarea>" +
      "<p><button class='btn small' data-act='interpret'>Interpret</button></p><div id='found'></div>" +
      "<div class='cols'>" + PF.map(function (f) { return fieldHTML(f, p[f[0]] == null ? "" : p[f[0]]); }).join("") + "</div>" +
      "<div id='formerr' class='blanks hidden'></div>" +
      "<div class='row'><button class='btn primary' data-act='save' data-id='" + esc(id || "") + "'>Save</button><button class='btn' data-act='close'>Cancel</button>" +
      (id ? "<span class='spacer'></span><button class='btn danger' data-act='delete' data-id='" + esc(id) + "'>Delete</button>" : "") + "</div>";
    showModal(h);
  }
  function interpret() {
    var got = PC.parsePaste($("#paste").value), keys = Object.keys(got);
    var LBL = { name: "Name", title: "Title", email: "Email", course: "Class", term: "Term", department: "Department", research: "Research" };
    keys.forEach(function (k) { var el = $("#f_" + k); if (el) el.value = got[k]; });
    $("#found").innerHTML = "<div class='found'>" + (keys.length
      ? "Filled in: " + keys.map(function (k) { return "<b>" + esc(LBL[k]) + "</b> = " + esc(got[k]); }).join(" · ") + ". Check these below."
      : "Couldn't recognize anything. Fill in the fields below by hand.") + "</div>";
  }
  function saveForm(id) {
    var p = id ? byId(id) : { id: uid(), history: [] };
    var vals = {};
    PF.forEach(function (f) { var el = $("#f_" + f[0]); vals[f[0]] = f[3] === "check" ? el.checked : el.value.trim(); });
    var errs = [];
    if (!vals.name) errs.push("Add their name.");
    if (vals.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals.email)) errs.push("That email doesn't look right.");
    if (vals.cadence && !(+vals.cadence >= 1 && +vals.cadence <= 365)) errs.push("Reminder interval must be between 1 and 365 days.");
    if (vals.lastContact && PC.parseDate(vals.lastContact) > PC.parseDate(today())) errs.push("Last contact can't be in the future.");
    var box = $("#formerr");
    if (errs.length) { box.innerHTML = errs.map(esc).join("<br>"); box.classList.remove("hidden"); return; }
    Object.keys(vals).forEach(function (k) { p[k] = vals[k]; });
    if (!id) state.profs.push(p);
    save(); closeModal(); render(); toast("Saved " + p.name);
  }

  /* ---------- draft composer ---------- */
  function openDraft(id, tid) {
    var p = byId(id), s = state.student, sug = PC.suggest(p, s, today());
    tid = tid || sug.id;
    var d = PC.build(tid, s, p);
    var h = "<h2>Email " + esc(p.name) + "</h2>" +
      "<label class='f'><span>Type of email</span><select id='dtype' data-id='" + esc(id) + "'>" +
      PC.TEMPLATES.map(function (t) { return "<option value='" + t.id + "'" + (t.id === tid ? " selected" : "") + ">" + esc(t.label) + (t.id === sug.id ? " (suggested)" : "") + "</option>"; }).join("") +
      "</select><small id='dpurpose'>" + esc(PC.TBYID[tid].purpose) + "</small></label>" +
      "<label class='f'><span>To</span><input type='text' id='dto' value='" + esc(p.email || "") + "'></label>" +
      "<label class='f'><span>Subject</span><input type='text' id='dsubj'></label>" +
      "<label class='f'><span>Message</span><textarea id='dbody' rows='14'></textarea></label>" +
      "<div id='dblanks'></div>" +
      "<div class='row'><button class='btn' data-act='copy'>Copy</button><button class='btn' data-act='mail' id='mailbtn'>Open in email app</button>" +
      "<button class='btn primary' data-act='sent' data-id='" + esc(id) + "'>Mark as sent</button><span class='spacer'></span><button class='btn' data-act='close'>Close</button></div>";
    showModal(h);
    $("#dsubj").value = d.subject; $("#dbody").value = d.body;
    checkBlanks();
  }
  function checkBlanks() {
    var b = PC.blanks($("#dsubj").value + "\n" + $("#dbody").value), box = $("#dblanks");
    if (!box) return;
    box.innerHTML = b.length
      ? "<div class='blanks'><b>" + b.length + " blank" + (b.length > 1 ? "s" : "") + " to fill in before sending</b> (anything in [[double brackets]]):<ul>" + b.map(function (x) { return "<li>" + esc(x.slice(2, -2)) + "</li>"; }).join("") + "</ul>Tip: fill these in the professor's profile and they'll appear automatically next time.</div>"
      : "<div class='blanks ok'>No blanks left. Read it once out loud, then send.</div>";
    $("#mailbtn").textContent = b.length ? "Open in email app (" + b.length + " blank" + (b.length > 1 ? "s" : "") + " left)" : "Open in email app";
  }
  function markSent(id) {
    var p = byId(id), t = $("#dtype").value;
    p.history = p.history || [];
    p.history.push({ date: today(), type: t, subject: $("#dsubj").value });
    p.lastContact = today(); p.dueOverride = ""; p.snoozeUntil = "";
    if (t === "congrats") p.theirNews = "";
    if (t === "intro" && p.relationship === "new" && p.inClassNow) { /* stays new until he changes it */ }
    save(); closeModal(); render();
    toast("Logged. Next reminder " + PC.pretty(PC.nextDue(p, today()).date));
  }

  /* ---------- log a meeting / reply ---------- */
  function openLog(id) {
    var p = byId(id);
    showModal("<h2>Log contact with " + esc(p.name) + "</h2>" +
      "<label class='f'><span>What happened</span><select id='ltype'><option value='meeting'>We met (office hours, coffee, a call)</option><option value='reply'>They replied to my email</option></select></label>" +
      "<label class='f'><span>What did they say or suggest?</span><small>Saved to their profile and used in your thank-you draft. Fits after 'I especially appreciated…'</small><input type='text' id='lnote' placeholder='e.g. your advice to apply for the summer research program'></label>" +
      "<div class='row'><button class='btn primary' data-act='logsave' data-id='" + esc(id) + "'>Save</button><button class='btn' data-act='close'>Cancel</button></div>");
  }
  function saveLog(id) {
    var p = byId(id), t = $("#ltype").value, note = $("#lnote").value.trim();
    p.history = p.history || [];
    p.history.push({ date: today(), type: t, note: note });
    p.lastContact = today();
    if (note) p.takeaway = note;
    if (t === "meeting") p.dueOverride = today(); // thank-you is due now
    save(); closeModal(); render();
    toast(t === "meeting" ? "Logged. A thank-you draft is now at the top of Reminders." : "Logged.");
  }

  /* ---------- About me ---------- */
  var SF = [
    ["name", "Your name", "", "text", "Sam Lee"],
    ["year", "Class year", "", "text", "sophomore"],
    ["major", "Major", "", "text", "economics"],
    ["school", "School", "", "text", "Washington and Lee"],
    ["careerGoal", "What you're working toward", "A phrase that fits after 'I'm working toward…'", "text", "a career in healthcare consulting"],
    ["news", "Your recent news", "1–2 sentences. Update this every few weeks; it powers your catch-up emails. Only put things that actually happened.", "area", "I just finished an internship at a regional hospital, working on patient wait times."],
    ["decision", "A decision you're weighing (optional)", "Fits after 'I'm…'. Used in advice emails.", "text", "deciding between a finance minor and a data science minor"],
    ["signature", "Email sign-off", "Your name, plus anything else you sign with.", "area", "Sam Lee\nClass of 2029"]
  ];
  function renderMe() {
    var s = state.student;
    view.innerHTML = "<h2>About me</h2><p class='sub'>Used in every draft. Keep <b>Your recent news</b> fresh: it's the reason most catch-up emails get written.</p><div class='card'>" +
      SF.map(function (f) { return fieldHTML(f, s[f[0]] || "").replace(/id='f_/g, "id='s_"); }).join("") +
      "<button class='btn primary' data-act='saveme'>Save</button></div>";
  }
  function saveMe() {
    SF.forEach(function (f) { state.student[f[0]] = $("#s_" + f[0]).value.trim(); });
    save(); toast("Saved");
  }

  /* ---------- Templates tab ---------- */
  function renderTemplates() {
    var demoS = { name: "{your name}", year: "{year}", major: "{major}", school: "{school}", careerGoal: "{career goal}", news: "{your recent news}", decision: "{decision you're weighing}" };
    var demoP = { name: "Jane {Lastname}", title: "Professor", course: "{class}", term: "{term}", memory: "{a specific memory from their class}", research: "{their research}", hook: "{what interests you about their work}", takeaway: "{what they told you}", theirNews: "{their news}", inClassNow: true };
    var h = "<h2>Email templates</h2><p class='sub'>Each draft is built from these, using what you've entered. Words in {braces} come from your profile and the professor's. Anything you haven't filled in shows up as a [[blank]].</p>";
    PC.TEMPLATES.forEach(function (t) {
      var d = t.build(demoS, demoP);
      h += "<div class='card tmpl'><div class='name'>" + esc(t.label) + "</div><div class='why'>" + esc(t.purpose) + "</div><div class='why'>For: " + esc(t.rel.map(function (r) { return PC.REL[r].short; }).join(", ")) + " professors</div><pre>Subject: " + esc(d.subject) + "\n\n" + esc(d.body) + "</pre></div>";
    });
    view.innerHTML = h;
  }

  /* ---------- Calendar & backup ---------- */
  function renderBackup() {
    view.innerHTML = "<h2>Calendar reminders &amp; backup</h2>" +
      "<div class='card'><h3 style='margin-top:0'>Get reminders even when this page is closed</h3><p>This page can only remind you while it's open. To get real phone/laptop notifications, download a calendar file and open it. It adds a repeating 9:00 AM event for each professor, on their schedule, with the current draft in the event notes.</p>" +
      "<p class='why'>Re-download after you add professors or send emails, so the dates stay accurate. On a Mac it opens in Calendar; on Google Calendar use Settings → Import.</p>" +
      "<button class='btn primary' data-act='ics'" + (state.profs.length ? "" : " disabled") + ">Download calendar file (.ics)</button></div>" +
      "<div class='card'><h3 style='margin-top:0'>Backup</h3><p>Everything is stored only in this browser on this computer. Download a backup now and then, and use it to move to another computer.</p>" +
      "<div class='row'><button class='btn' data-act='export'>Download backup</button><label class='btn'>Restore from backup <input type='file' id='importfile' accept='.json,application/json' class='hidden'></label></div><div id='importmsg'></div></div>";
  }
  function download(name, text, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  function importFile(file) {
    var r = new FileReader();
    r.onload = function () {
      var msg = $("#importmsg");
      try {
        var d = JSON.parse(r.result);
        if (!d || !Array.isArray(d.profs) || typeof d.student !== "object") throw new Error("not a Professor Connect backup");
        state = { student: d.student || {}, profs: d.profs.filter(function (p) { return p && typeof p === "object"; }).map(function (p) { p.id = p.id || uid(); p.history = Array.isArray(p.history) ? p.history : []; return p; }) };
        save(); msg.innerHTML = "<div class='blanks ok'>Restored " + state.profs.length + " professors.</div>";
      } catch (e) { msg.innerHTML = "<div class='blanks'>Couldn't restore: " + esc(e.message) + "</div>"; }
    };
    r.readAsText(file);
  }

  /* ---------- sample data ---------- */
  function loadSample() {
    var t = today();
    if (!state.student.name) state.student = { name: "Sam Lee", year: "sophomore", major: "economics", school: "Example University", careerGoal: "a career in healthcare consulting", news: "", decision: "", signature: "Sam Lee", sample: true };
    state.profs.push(
      { id: uid(), sample: true, name: "Jane Rivera", title: "Professor", email: "rivera@example.edu", department: "Economics", relationship: "former", goal: "rec", course: "ECON 101", term: "Fall 2025", memory: "Your lecture on why hospitals charge different prices for the same procedure is what got me interested in healthcare.", research: "health economics", lastContact: PC.addDays(t, -75), history: [] },
      { id: uid(), sample: true, name: "Marcus Okafor", title: "Dr.", email: "okafor@example.edu", department: "Statistics", relationship: "new", inClassNow: true, goal: "research", course: "STAT 210", term: "Spring 2027", research: "sports analytics", hook: "", history: [] },
      { id: uid(), sample: true, name: "Elena Park", title: "Professor", email: "park@example.edu", department: "Business", relationship: "current", inClassNow: true, goal: "mentor", course: "BUS 201", term: "Fall 2026", lastContact: PC.addDays(t, -10), history: [] }
    );
    save(); render(); toast("Sample data loaded (marked SAMPLE)");
  }
  function clearSample() {
    state.profs = state.profs.filter(function (p) { return !p.sample; });
    if (state.student.sample) state.student = {};
    save(); render();
  }

  /* ---------- modal & events ---------- */
  function showModal(h) { sheet.innerHTML = h; modal.classList.remove("hidden"); sheet.scrollTop = 0; modal.scrollTop = 0; }
  function closeModal() { modal.classList.add("hidden"); sheet.innerHTML = ""; }
  modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.classList.contains("hidden")) closeModal(); });

  document.addEventListener("input", function (e) { if (e.target.id === "dbody" || e.target.id === "dsubj") checkBlanks(); });
  document.addEventListener("change", function (e) {
    if (e.target.id === "dtype") {
      var p = byId(e.target.getAttribute("data-id")), d = PC.build(e.target.value, state.student, p);
      $("#dsubj").value = d.subject; $("#dbody").value = d.body; $("#dpurpose").textContent = PC.TBYID[e.target.value].purpose; checkBlanks();
    }
    if (e.target.id === "importfile" && e.target.files[0]) importFile(e.target.files[0]);
  });
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-go]"); if (g) { e.preventDefault(); go(g.getAttribute("data-go")); return; }
    var b = e.target.closest("[data-act]"); if (!b) return;
    var act = b.getAttribute("data-act"), id = b.getAttribute("data-id");
    switch (act) {
      case "add": openForm(null); break;
      case "edit": openForm(id); break;
      case "interpret": interpret(); break;
      case "save": saveForm(id); break;
      case "close": closeModal(); break;
      case "delete":
        if (b.getAttribute("data-armed")) { state.profs = state.profs.filter(function (p) { return p.id !== id; }); save(); closeModal(); render(); toast("Deleted"); }
        else { b.setAttribute("data-armed", "1"); b.textContent = "Click again to delete"; }
        break;
      case "draft": openDraft(id); break;
      case "copy":
        var txt = "Subject: " + $("#dsubj").value + "\n\n" + $("#dbody").value;
        if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast("Copied"); }, function () { toast("Couldn't copy. Select the text and copy it manually."); });
        else toast("Couldn't copy. Select the text and copy it manually.");
        break;
      case "mail": window.location.href = PC.mailto($("#dto").value, $("#dsubj").value, $("#dbody").value); break;
      case "sent": markSent(id); break;
      case "snooze": var p = byId(id); p.snoozeUntil = PC.addDays(today(), 7); save(); render(); toast("Snoozed until " + PC.pretty(p.snoozeUntil)); break;
      case "log": openLog(id); break;
      case "logsave": saveLog(id); break;
      case "saveme": saveMe(); break;
      case "ics": download("professor-reminders.ics", PC.toICS(state.profs, state.student, today()), "text/calendar"); toast("Calendar file downloaded. Open it to add the reminders."); break;
      case "export": download("professor-connect-backup-" + today() + ".json", JSON.stringify(state, null, 2), "application/json"); break;
      case "sample": loadSample(); break;
      case "clear-sample": clearSample(); break;
    }
  });

  window.__PCAPP = { state: function () { return state; }, render: render, go: go };
  render();
})();
