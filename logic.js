/* Professor Connect — pure logic (no DOM). Loaded by index.html and by the tests. */
var PC = (function () {
  var DAY = 86400000;

  /* ---------- dates (all YYYY-MM-DD strings, math done in UTC to dodge DST) ---------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function fmt(t) { var d = new Date(t); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); }
  function addDays(s, n) { return fmt(parseDate(s) + n * DAY); }
  function daysBetween(a, b) { return Math.round((parseDate(b) - parseDate(a)) / DAY); }
  function todayStr(now) { now = now || new Date(); return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()); }
  function pretty(s) {
    var t = parseDate(s); if (t === null) return "";
    var M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    var d = new Date(t); return M[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + d.getUTCFullYear();
  }

  /* ---------- relationships & cadence ---------- */
  var REL = {
    "new":     { label: "New professor (want to get to know)", short: "New", cadence: 21 },
    "current": { label: "Current professor (taking their class now)", short: "Current", cadence: 30 },
    "former":  { label: "Former professor (keep the relationship)", short: "Former", cadence: 60 }
  };
  var GOALS = {
    "stay":       "Stay in touch",
    "mentor":     "Mentorship / career advice",
    "research":   "Research or project opportunity",
    "rec":        "Future recommendation letter"
  };
  function cadenceOf(p) {
    var c = parseInt(p.cadence, 10);
    if (c >= 1 && c <= 365) return c;
    return (REL[p.relationship] || REL.former).cadence;
  }

  /* When is this professor next due?  Returns {date, days, status, why} */
  function nextDue(p, today) {
    var base, why;
    if (parseDate(p.lastContact) !== null) {
      base = addDays(p.lastContact, cadenceOf(p));
      why = "every " + cadenceOf(p) + " days since your last contact on " + pretty(p.lastContact);
    } else {
      base = today; why = "you haven't reached out yet";
    }
    if (parseDate(p.dueOverride) !== null && parseDate(p.dueOverride) < parseDate(base)) {
      base = p.dueOverride; why = "follow up on your recent meeting";
    }
    if (parseDate(p.snoozeUntil) !== null && parseDate(p.snoozeUntil) > parseDate(base)) {
      base = p.snoozeUntil; why = "snoozed until " + pretty(p.snoozeUntil);
    }
    var days = daysBetween(today, base);
    var status = days < 0 ? "overdue" : days === 0 ? "today" : days <= 7 ? "soon" : "later";
    return { date: base, days: days, status: status, why: why };
  }

  function dueList(profs, today) {
    return profs.map(function (p) { return { p: p, due: nextDue(p, today) }; })
      .sort(function (a, b) { return a.due.days - b.due.days || String(a.p.name).localeCompare(String(b.p.name)); });
  }

  /* ---------- name helpers ---------- */
  function lastName(name) {
    var parts = String(name || "").replace(/^(prof(essor)?\.?|dr\.?|dean)\s+/i, "").replace(/,?\s*(ph\.?d\.?|jr\.?|sr\.?|iii|ii)$/i, "").trim().split(/\s+/);
    return parts[parts.length - 1] || "";
  }
  function salutation(p) {
    var t = (p.title || "Professor").trim();
    var ln = lastName(p.name);
    return "Dear " + t + (ln ? " " + ln : " [[their last name]]") + ",";
  }

  /* ---------- templates ---------- */
  // f(): use the value if present, otherwise a [[blank]] he must fill in before sending.
  function f(v, prompt) { v = String(v || "").trim(); return v ? v : "[[" + prompt + "]]"; }
  function has(v) { return String(v || "").trim().length > 0; }
  function sentence(v) { v = String(v || "").trim(); if (!v) return v; if (!/[.!?]$/.test(v)) v += "."; return v.charAt(0).toUpperCase() + v.slice(1); }
  function intro(s) {
    var bits = "My name is " + f(s.name, "your name");
    var who = [s.year, s.major ? s.major + " major" : ""].filter(has).join(" ");
    if (who) bits += ", and I'm a " + who + (has(s.school) ? " at " + s.school : "");
    return bits + ".";
  }
  function courseRef(p) { return has(p.course) ? p.course + (has(p.term) ? " (" + p.term + ")" : "") : ""; }
  function sign(s) { return has(s.signature) ? s.signature.trim() : f(s.name, "your name"); }

  var TEMPLATES = [
    { id: "intro", label: "First introduction", rel: ["new"],
      purpose: "Introduce yourself to a professor you haven't met, show genuine interest in their work, and ask for a short office-hours meeting.",
      needs: [["s", "name"], ["s", "year"], ["s", "major"], ["p", "research"], ["p", "hook"]],
      build: function (s, p) {
        var why = has(p.course)
          ? "I'm " + (p.inClassNow ? "in your " : "planning to take your ") + p.course + " class" + (has(p.term) ? " in " + p.term : "") + ", and I wanted to introduce myself before we get too far into the semester."
          : "I'm reaching out because I've become interested in " + f(p.research, "their field or research area") + ".";
        var hook = has(p.hook) ? sentence(p.hook)
          : "[[One specific sentence on what interests you about their work: a paper, a project, a talk, or something from their faculty page]]";
        return {
          subject: has(p.course) ? "Introduction from a " + p.course + " student" : "Introduction from a " + f(s.school, "your school") + " student",
          body: [salutation(p), "",
            intro(s) + " " + why, "",
            hook + (has(s.careerGoal) ? " I'm working toward " + s.careerGoal + ", so I'd really like to hear how you got into this area." : ""), "",
            "Would you have 15–20 minutes during office hours in the next couple of weeks? I'm happy to work around your schedule.", "",
            "Thank you,", sign(s)].join("\n")
        };
      } },

    { id: "meeting-thanks", label: "Thank you after a meeting", rel: ["new", "current", "former"],
      purpose: "Send within 24 hours of meeting. Name one specific thing they said and the next step you'll take. This is what makes them remember you.",
      needs: [["p", "takeaway"]],
      build: function (s, p) {
        return {
          subject: "Thank you for meeting with me",
          body: [salutation(p), "",
            "Thank you for taking the time to meet with me. I especially appreciated " + f(p.takeaway, "one specific thing they said or suggested, e.g. 'your suggestion to look into the summer research program'") + ".", "",
            "As a next step, I'm going to [[the concrete thing you'll do because of their advice]]. I'll let you know how it goes.", "",
            "Thanks again,", sign(s)].join("\n")
        };
      } },

    { id: "office-hours", label: "Heads-up before office hours", rel: ["current", "new"],
      purpose: "For a professor you have now. Tell them you're coming to office hours and what you want to talk about, so the conversation goes beyond the homework.",
      needs: [["p", "course"], ["p", "memory"], ["s", "careerGoal"]],
      build: function (s, p) {
        return {
          subject: "Office hours" + (has(p.course) ? " — " + p.course : ""),
          body: [salutation(p), "",
            "I've been enjoying " + (has(p.course) ? p.course : "your class") + " so far. " + (has(p.memory) ? sentence(p.memory) : "[[One specific topic or moment from class that you found interesting]]"), "",
            "I'm planning to stop by your office hours on [[day]] and would love to talk about " + (has(s.careerGoal) ? "how this connects to my interest in " + s.careerGoal : "[[what you'd like to discuss beyond the homework]]") + ". If there's anything you'd suggest I read beforehand, I'd be glad to.", "",
            "Best,", sign(s)].join("\n")
        };
      } },

    { id: "end-of-term", label: "End-of-semester thank you", rel: ["current", "former"],
      purpose: "At the end of a term, thank them for something specific. Short, sincere, and it keeps the door open.",
      needs: [["p", "course"], ["p", "memory"]],
      build: function (s, p) {
        return {
          subject: "Thank you for " + (has(p.course) ? p.course : "a great semester"),
          body: [salutation(p), "",
            "As the semester wraps up, I wanted to say thank you for " + f(p.course, "the class name") + ". " + (has(p.memory) ? sentence(p.memory) : "[[The most valuable thing you took from the class, in one specific sentence]]"), "",
            (has(s.careerGoal) ? "It's shaped how I'm thinking about " + s.careerGoal + ". " : "") + "I'd love to stay in touch and keep you posted on what I'm working on.", "",
            "Have a restful break,", sign(s)].join("\n")
        };
      } },

    { id: "update", label: "Catch-up update", rel: ["former"],
      purpose: "The core keep-in-touch email. Share real news, connect it back to their class, and ask about their work.",
      needs: [["s", "news"], ["p", "course"], ["p", "memory"], ["p", "research"]],
      build: function (s, p) {
        var cr = courseRef(p);
        return {
          subject: "An update from a former " + (has(p.course) ? p.course + " " : "") + "student",
          body: [salutation(p), "",
            "I hope your semester is going well. " + (cr ? "I took " + cr + " with you, and " : "") + "I wanted to share a quick update. " + (has(s.news) ? sentence(s.news) : "[[1–2 sentences on what you've been up to: a class, internship, project, or decision]]"), "",
            has(p.memory) ? "Something from your class that still comes up for me: " + p.memory.trim().replace(/[.!?]$/, "") + "."
              : "[[One way something from their class has shown up in what you're doing now]]", "",
            "I'd love to hear what you're working on these days" + (has(p.research) ? ", especially anything new on " + p.research : "") + ".", "",
            "Best,", sign(s)].join("\n")
        };
      } },

    { id: "article", label: "Share an article", rel: ["former", "current"],
      purpose: "Low-pressure reason to write: send something related to their research with one thought of your own. No ask attached.",
      needs: [["p", "research"]],
      build: function (s, p) {
        return {
          subject: "Thought of you" + (has(p.research) ? ": " + p.research : ""),
          body: [salutation(p), "",
            "I came across [[article title and link]] and thought of you" + (has(p.research) ? ", given your work on " + p.research : "") + ". [[One sentence on what struck you about it, or a question it raised for you]]", "",
            "I hope all is well" + (has(p.course) ? ". I still think about " + p.course + " often" : "") + ".", "",
            "Best,", sign(s)].join("\n")
        };
      } },

    { id: "advice", label: "Ask for advice", rel: ["former", "current", "new"],
      purpose: "Professors like being asked for advice they're qualified to give. Name the decision and why their view matters.",
      needs: [["s", "decision"], ["p", "research"], ["p", "course"]],
      build: function (s, p) {
        var why = has(p.research) ? "your experience in " + p.research : has(p.course) ? "how much I learned from you in " + p.course : "[[why their perspective matters to you]]";
        return {
          subject: "Would value your advice",
          body: [salutation(p), "",
            "I'm " + f(s.decision, "the decision you're weighing, e.g. 'deciding between two summer internships'") + ", and given " + why + ", I'd really value your perspective.", "",
            "Would you have 15 minutes in the next few weeks, in person or over Zoom? I'm happy to work around your schedule.", "",
            "Thank you,", sign(s)].join("\n")
        };
      } },

    { id: "congrats", label: "Congratulate them", rel: ["former", "current", "new"],
      purpose: "When they publish, win an award, or get news. Use their news field. Keep it short.",
      needs: [["p", "theirNews"]],
      build: function (s, p) {
        return {
          subject: "Congratulations!",
          body: [salutation(p), "",
            "I just saw " + f(p.theirNews, "their news, e.g. 'your new paper on rural healthcare access'") + ". Congratulations! [[One sentence on why it caught your attention]]", "",
            (has(p.course) ? "I hope things are going well, and I still think about " + p.course + " often." : "I hope things are going well."), "",
            "Best,", sign(s)].join("\n")
        };
      } },

    { id: "holiday", label: "Holiday / new-year note", rel: ["former", "current"],
      purpose: "A December check-in. Easy, expected, and it keeps you on their radar.",
      needs: [["p", "course"], ["s", "news"]],
      build: function (s, p) {
        return {
          subject: "Happy holidays",
          body: [salutation(p), "",
            "As the year wraps up, I wanted to send a quick note of thanks." + (has(p.course) ? " I'm still grateful for " + p.course + "." : ""), "",
            has(s.news) ? "A quick update on my end: " + s.news.trim().replace(/[.!?]$/, "") + "." : "[[Optional: one sentence on what you've been up to]]", "",
            "Wishing you a restful break and a happy new year.", "",
            "Best,", sign(s)].join("\n")
        };
      } },

    { id: "rec", label: "Recommendation letter request", rel: ["former", "current"],
      purpose: "Only send to someone you've kept in touch with. Ask at least 3 weeks before the deadline and offer materials.",
      needs: [["p", "course"], ["p", "memory"]],
      build: function (s, p) {
        var cr = courseRef(p);
        return {
          subject: "Recommendation letter request",
          body: [salutation(p), "",
            "I'm applying to [[program or opportunity]], due [[deadline]], and I wanted to ask whether you'd feel comfortable writing a strong letter of recommendation for me.", "",
            (cr ? "I took " + cr + " with you. " : "") + (has(p.memory) ? sentence(p.memory) : "[[One specific piece of work or moment from their class they might remember you for]]"), "",
            "If you're able to, I'll send my résumé, a draft of my statement, and a short list of points that might be useful. And if the timing doesn't work, I completely understand.", "",
            "Thank you for considering it,", sign(s)].join("\n")
        };
      } }
  ];
  var TBYID = {}; TEMPLATES.forEach(function (t) { TBYID[t.id] = t; });

  function build(id, student, prof) { return TBYID[id].build(student || {}, prof || {}); }
  function blanks(text) { return String(text || "").match(/\[\[[\s\S]*?\]\]/g) || []; }

  /* ---------- pick the right email for right now ---------- */
  function sentWithin(hist, type, days, today) {
    return hist.some(function (h) { return h.type === type && parseDate(h.date) !== null && daysBetween(h.date, today) <= days; });
  }
  function inEndOfTerm(today) {
    var md = today.slice(5);
    return (md >= "11-20" && md <= "12-20") || (md >= "04-20" && md <= "05-20");
  }
  function inHoliday(today) { var md = today.slice(5); return md >= "12-01" || md <= "01-05"; }

  function suggest(p, s, today) {
    s = s || {};
    var hist = p.history || [];
    var last = hist.length ? hist[hist.length - 1].type : null;
    var emails = hist.filter(function (h) { return TBYID[h.type]; });
    var r = function (id, why) { return { id: id, why: why }; };

    if (last === "meeting") return r("meeting-thanks", "You logged a meeting. Thank them within 24 hours.");
    if (p.relationship === "new") {
      if (!emails.length) return r("intro", "You haven't introduced yourself yet.");
      if (!hist.some(function (h) { return h.type === "meeting"; }) && p.inClassNow) return r("office-hours", "You've introduced yourself. Next step is a real conversation in office hours.");
      return r(has(s.decision) ? "advice" : "article", "Build the relationship with a reason to talk that isn't a request.");
    }
    if (has(p.theirNews) && !sentWithin(hist, "congrats", 120, today)) return r("congrats", "You noted news about them that you haven't congratulated them on.");
    if (inEndOfTerm(today) && (p.relationship === "current" || p.inClassNow) && !sentWithin(hist, "end-of-term", 60, today))
      return r("end-of-term", "It's the end of the semester. A specific thank-you now is remembered.");
    if (inHoliday(today) && p.relationship === "former" && !sentWithin(hist, "holiday", 300, today))
      return r("holiday", "December is a natural, low-pressure time to check in.");
    if (p.relationship === "current") {
      if (!hist.some(function (h) { return h.type === "meeting"; })) return r("office-hours", "Go to office hours about something beyond the homework.");
      return r("article", "Keep the conversation going between office hours.");
    }
    // former: rotate, preferring ones he has material for, never the same type twice in a row
    var options = [
      { id: "update", ok: has(s.news) },
      { id: "article", ok: has(p.research) },
      { id: "advice", ok: has(s.decision) }
    ];
    var pick = options.filter(function (o) { return o.id !== last && o.ok; })[0]
      || options.filter(function (o) { return o.id !== last; })[0];
    var why = { update: "Share what you've been up to and connect it to their class.",
                article: "Send something related to their work. No ask attached.",
                advice: "Ask for advice on a decision you're facing." }[pick.id];
    return r(pick.id, why);
  }

  /* ---------- "what should I fill in?" coaching ---------- */
  var FIELD_HELP = {
    "s.name": "Your name", "s.year": "Your class year", "s.major": "Your major",
    "s.careerGoal": "What you're working toward (e.g. 'a career in healthcare consulting')",
    "s.news": "Recent news about you (update this every few weeks)",
    "s.decision": "A decision you're weighing",
    "p.course": "Which class you took / are taking with them",
    "p.memory": "One specific memory from their class (written as a sentence)",
    "p.research": "What they research or teach (a short phrase)",
    "p.hook": "What specifically interests you about their work",
    "p.takeaway": "What they told you last time you talked",
    "p.theirNews": "Their recent news (paper, award, book)"
  };
  function coach(p, s, today) {
    var t = suggest(p, s, today || todayStr());
    var missing = [];
    TBYID[t.id].needs.forEach(function (n) {
      var src = n[0] === "s" ? s : p;
      if (!has((src || {})[n[1]])) missing.push(FIELD_HELP[n[0] + "." + n[1]] || n[1]);
    });
    // general profile strength
    var core = p.relationship === "new" ? ["research", "hook", "email"] : ["course", "memory", "research", "email"];
    var got = core.filter(function (k) { return has(p[k]); }).length;
    return { score: Math.round(100 * got / core.length), missing: missing, coreMissing: core.filter(function (k) { return !has(p[k]); }) };
  }

  /* ---------- paste-anything interpreter ---------- */
  function parsePaste(text) {
    text = String(text || "");
    var out = {};
    var em = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    if (em) out.email = em[0];
    var nm = text.match(/\b(Professor|Prof\.?|Dr\.?|Dean)[ \t]+((?:[A-Z][a-zA-Z'\-]+\.?[ \t]?){1,3})/);
    if (nm) {
      out.title = /^prof/i.test(nm[1]) ? "Professor" : /^dr/i.test(nm[1]) ? "Dr." : "Dean";
      out.name = nm[2].trim();
    }
    var course = text.match(/\b([A-Z]{2,5})[\s-]?(\d{3,4}[A-Z]?)\b/);
    if (course) out.course = course[1] + " " + course[2];
    var term = text.match(/\b(Fall|Spring|Summer|Winter)\s+(20\d\d)\b/i);
    if (term) out.term = term[1].charAt(0).toUpperCase() + term[1].slice(1).toLowerCase() + " " + term[2];
    var dept = text.match(/Department of ([A-Z][A-Za-z&' ]*[A-Za-z])(?=\s*(?:[\n.,;]|$))/);
    if (dept) out.department = dept[1].trim();
    var res = text.match(/(?:research(?:es)? (?:interests? (?:include|are|is)|focuses on|on)|studies|specializ(?:es|ing) in)\s*:?\s*([^.\n]+)/i);
    if (res) out.research = res[1].trim().replace(/[,;]\s*$/, "");
    return out;
  }

  /* ---------- calendar export (.ics) ---------- */
  function icsEsc(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
  function fold(line) {
    var out = [], first = true;
    while (line.length > (first ? 73 : 72)) { out.push((first ? "" : " ") + line.slice(0, first ? 73 : 72)); line = line.slice(first ? 73 : 72); first = false; }
    out.push((first ? "" : " ") + line);
    return out.join("\r\n");
  }
  function toICS(profs, student, today) {
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Professor Connect//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Professor Connect"];
    var stamp = today.replace(/-/g, "") + "T000000Z";
    profs.forEach(function (p) {
      var d = nextDue(p, today), sug = suggest(p, student, today), dr = build(sug.id, student, p);
      var start = (parseDate(d.date) < parseDate(today) ? today : d.date).replace(/-/g, "");
      var desc = "Suggested: " + TBYID[sug.id].label + "\n" + sug.why +
        "\n\nOpen Professor Connect for a fresh draft, then click 'Mark as sent'.\n\n--- Draft ---\nTo: " + (p.email || "") +
        "\nSubject: " + dr.subject + "\n\n" + dr.body;
      L.push("BEGIN:VEVENT", "UID:pc-" + p.id + "@professor-connect", "DTSTAMP:" + stamp,
        "DTSTART:" + start + "T090000", "DURATION:PT15M",
        "RRULE:FREQ=DAILY;INTERVAL=" + cadenceOf(p),
        fold("SUMMARY:" + icsEsc("Email " + (p.title || "Professor") + " " + lastName(p.name) + " (" + TBYID[sug.id].label + ")")),
        fold("DESCRIPTION:" + icsEsc(desc)),
        "BEGIN:VALARM", "ACTION:DISPLAY", fold("DESCRIPTION:" + icsEsc("Time to email " + p.name)), "TRIGGER:PT0S", "END:VALARM",
        "END:VEVENT");
    });
    L.push("END:VCALENDAR");
    return L.join("\r\n") + "\r\n";
  }

  function mailto(email, subject, body) {
    return "mailto:" + encodeURIComponent(email || "").replace(/%40/g, "@") + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  }

  return { parseDate: parseDate, fmt: fmt, addDays: addDays, daysBetween: daysBetween, todayStr: todayStr, pretty: pretty,
    REL: REL, GOALS: GOALS, cadenceOf: cadenceOf, nextDue: nextDue, dueList: dueList,
    lastName: lastName, salutation: salutation, TEMPLATES: TEMPLATES, TBYID: TBYID, build: build, blanks: blanks,
    suggest: suggest, coach: coach, FIELD_HELP: FIELD_HELP, parsePaste: parsePaste, toICS: toICS, mailto: mailto };
})();
