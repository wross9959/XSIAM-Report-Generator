const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) =>
    Array.from(el.querySelectorAll(sel));
const storeKey = "irg.repo.v1";

const defaultActions = `The events noted above were investigated in XSIAM. Events from the entities involved during the time of the incident were analyzed.`;

const steps = [
    { id: "meta", title: "Incident Details" },
    { id: "desc", title: "Description" },
    { id: "find", title: "Findings" },
    { id: "evid", title: "Evidence" },
    { id: "overview", title: "Overview" },
    { id: "actions", title: "Actions Performed" },
    { id: "opt", title: "Optional Sections" },
    { id: "summary", title: "Summary & Outcome" },
    { id: "review", title: "Review & Export" },
];

/* ---------- repo (localStorage) ---------- */
function loadRepo() {
    try {
        return JSON.parse(
            localStorage.getItem(storeKey) || '{"items":[]}'
        );
    } catch {
        return { items: [] };
    }
}
function saveRepo(repo) {
    localStorage.setItem(storeKey, JSON.stringify(repo));
}
function addToRepo(item) {
    const repo = loadRepo();
    const i = repo.items.findIndex((x) => x.id === item.id);
    if (i >= 0) repo.items[i] = item;
    else repo.items.unshift(item);
    saveRepo(repo);
    renderHome();
}
function deleteFromRepo(id) {
    const repo = loadRepo();
    repo.items = repo.items.filter((x) => x.id !== id);
    saveRepo(repo);
    renderHome();
}

/* ---------- UI: tabs ---------- */
$$(".tab").forEach((t) => {
    t.onclick = () => {
        $$(".tab").forEach((x) => x.classList.remove("active"));
        t.classList.add("active");
        $("#home").classList.toggle(
            "hidden",
            t.dataset.tab !== "home"
        );
        $("#new").classList.toggle(
            "hidden",
            t.dataset.tab !== "new"
        );
    };
});

function statusPill(s) {
    const map = {
        "Under Investigation": "s-invest",
        "Closed – Benign": "s-closed",
        "Closed – Action Taken": "s-good",
        Escalated: "s-bad",
    };
    const cls = map[s] || "s-invest";
    return `<span class="pill ${cls}">${s}</span>`;
}

function renderHome() {
    const repo = loadRepo();
    if (!repo.items.length) {
        $(
            "#homeTableWrap"
        ).innerHTML = `<p class="muted">No incidents saved yet.</p>`;
        return;
    }
    let rows = repo.items
        .map(
            (x) => `
<tr>
<td>${x.id || "-"}</td>
<td>${x.occurred ? new Date(x.occurred).toLocaleString() : "-"}</td>
<td>${x.severity || "-"}</td>
<td>${statusPill(x.status || "Under Investigation")}</td>
<td class="small">${(x.description || "").slice(0, 80)}${
                (x.description || "").length > 80 ? "…" : ""
            }</td>
<td>
<button data-act="open" data-id="${x.id}">Open</button>
<button data-act="del" data-id="${x.id}">Delete</button>
</td>
</tr>`
        )
        .join("");
    $("#homeTableWrap").innerHTML = `
<table>
<thead><tr>
<th>Incident ID</th><th>Occurred</th><th>Severity</th><th>Status</th><th>Description</th><th></th>
</tr></thead>
<tbody>${rows}</tbody>
</table>`;
    // actions
    $("#homeTableWrap").onclick = (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const id = btn.dataset.id;
        const act = btn.dataset.act;
        const repo = loadRepo();
        const item = repo.items.find((x) => x.id === id);
        if (act === "open" && item) {
            // load into wizard
            formState = item;
            goTab("new");
            buildWizard();
            renderStep();
            window.scrollTo({ top: 0, behavior: "smooth" });
        } else if (act === "del") {
            if (confirm("Delete this saved incident?"))
                deleteFromRepo(id);
        }
    };
}
function goTab(name) {
    $$(".tab").forEach((x) =>
        x.classList.toggle("active", x.dataset.tab === name)
    );
    $("#home").classList.toggle("hidden", name !== "home");
    $("#new").classList.toggle("hidden", name !== "new");
}

/* ---------- form state ---------- */
let formState = {
    id: "",
    occurred: "",
    severity: "Low",
    status: "Under Investigation",
    description: "",
    findings: {
        host: false,
        user: false,
        files: false,
        cloud: false,
        transfers: false,
    },
    host: {
        name: "",
        ip: "",
        os: "",
        type: "",
        domain: "",
        installDate: "",
    },
    user: { username: "", ip: "", lastLogin: "", lastAuth: "" },
    files: { filename: "", hash: "", path: "", cmd: "" },
    evidence: {
        vt: { fileName: "", fileHash: "", result: "" },
        ipvoid: { hostName: "", hostIp: "", result: "" },
    },
    overview: "",
    actions: defaultActions,
    includeRecommendations: false,
    recommendations: "",
    includeClientInfo: false,
    clientInfo: "",
    summaryOutcome: "",
};

/* ---------- wizard building ---------- */
function buildStepper(activeIdx = 0) {
    $("#stepper").innerHTML = steps
        .map(
            (s, i) =>
                `<div class="chip ${
                    i === activeIdx ? "active" : ""
                }">${i + 1}. ${s.title}</div>`
        )
        .join("");
}

function inputRow(
    id,
    labelTxt,
    type = "text",
    valueKey,
    attrs = ""
) {
    const val = getByPath(formState, valueKey) || "";
    return `
<div class="field">
<label for="${id}">${labelTxt}</label>
<input id="${id}" type="${type}" ${attrs} value="${escapeHtml(
        val
    )}" data-bind="${valueKey}">
</div>`;
}
function textareaRow(id, labelTxt, valueKey, placeholder = "") {
    const val = getByPath(formState, valueKey) || "";
    return `
<div class="field">
<label for="${id}">${labelTxt}</label>
<textarea id="${id}" placeholder="${escapeHtml(
        placeholder
    )}" data-bind="${valueKey}">${escapeHtml(val)}</textarea>
</div>`;
}
function checkboxRow(id, labelTxt, valueKey) {
    const val = !!getByPath(formState, valueKey);
    return `
<label class="toggle"><input id="${id}" type="checkbox" ${
        val ? "checked" : ""
    } data-bind="${valueKey}"><span>${labelTxt}</span></label>`;
}
function selectRow(id, labelTxt, valueKey, options) {
    const val = getByPath(formState, valueKey) || "";
    const opts = options
        .map(
            (o) =>
                `<option ${
                    o === val ? "selected" : ""
                }>${o}</option>`
        )
        .join("");
    return `
<div class="field">
<label for="${id}">${labelTxt}</label>
<select id="${id}" data-bind="${valueKey}">${opts}</select>
</div>`;
}
function escapeHtml(s) {
    return String(s ?? "").replace(
        /[&<>"']/g,
        (m) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;",
            }[m])
    );
}
function setByPath(obj, path, val) {
    const parts = path.split(".");
    let cur = obj;
    parts.slice(0, -1).forEach((p) => {
        if (!(p in cur)) cur[p] = {};
        cur = cur[p];
    });
    cur[parts.at(-1)] = val;
}
function getByPath(obj, path) {
    return path
        .split(".")
        .reduce((o, p) => (o ? o[p] : undefined), obj);
}

let stepIndex = 0;

function buildWizard() {
    // nothing persistent here; the step renderer will fill content
}

function renderStep() {
    buildStepper(stepIndex);
    const s = steps[stepIndex].id;
    let html = "";
    if (s === "meta") {
        html = `
<div class="row">
${inputRow("id", "Incident ID", "text", "id")}
${inputRow(
"occurred",
"Occurred (local time)",
"datetime-local",
"occurred"
)}
</div>
<div class="row">
${selectRow("severity", "Severity", "severity", [
"Low",
"Medium",
"High",
"Critical",
])}
${selectRow("status", "Current Status", "status", [
"Under Investigation",
"Escalated",
"Closed – Benign",
"Closed – Action Taken",
])}
</div>`;
    }
    if (s === "desc") {
        html = textareaRow(
            "description",
            "Description (paste from alert)",
            "description",
            "Paste raw alert description here…"
        );
    }
    if (s === "find") {
        html = `
<div class="h">Select finding categories to include</div>
<div class="grid">
${checkboxRow("f_host", "Host", "findings.host")}
${checkboxRow("f_user", "User", "findings.user")}
${checkboxRow("f_files", "Files", "findings.files")}
${checkboxRow("f_cloud", "Cloud", "findings.cloud")}
${checkboxRow("f_trans", "Uploads/Downloads", "findings.transfers")}
</div>
<div class="hr"></div>
<div id="findingsDetail"></div>
`;
    }
    if (s === "evid") {
        html = `
<div class="h">VirusTotal Checks (if files were involved)</div>
<div class="row">
${inputRow("vt_file", "File Name", "text", "evidence.vt.fileName")}
${inputRow("vt_hash", "File Hash", "text", "evidence.vt.fileHash")}
</div>
${textareaRow(
"vt_res",
"Result",
"evidence.vt.result",
"Summary or link refs"
)}
<div class="hr"></div>
<div class="h">IPVOID Checks (if user/host network indicators were involved)</div>
<div class="row">
${inputRow("ipv_host", "Host Name", "text", "evidence.ipvoid.hostName")}
${inputRow("ipv_ip", "Host IP", "text", "evidence.ipvoid.hostIp")}
</div>
${textareaRow(
"ipv_res",
"Result",
"evidence.ipvoid.result",
"Reputation, blacklist hits, geo, etc."
)}
`;
    }
    if (s === "overview") {
        html = textareaRow(
            "overviewTxt",
            "Overview (additional observations)",
            "overview",
            "Anything worth calling out (timelines, related alerts, artifacts)…"
        );
    }
    if (s === "actions") {
        html = textareaRow(
            "actionsTxt",
            "Actions Performed (defaulted, edit as needed)",
            "actions",
            defaultActions
        );
    }
    if (s === "opt") {
        html = `
${checkboxRow(
"chkRec",
"Include Recommendations section",
"includeRecommendations"
)}
<div id="recWrap" class="${
formState.includeRecommendations ? "" : "hidden"
}">
${textareaRow(
"recs",
"Recommendations",
"recommendations",
"Short, prescriptive next steps for the client"
)}
</div>
<div class="spacer"></div>
${checkboxRow(
"chkCli",
"Include Client Information Required",
"includeClientInfo"
)}
<div id="cliWrap" class="${formState.includeClientInfo ? "" : "hidden"}">
${textareaRow(
"clientInfo",
"Client Information Required",
"clientInfo",
"E.g., ask to confirm activity, provide logs, etc."
)}
</div>
`;
    }
    if (s === "summary") {
        html = `
${textareaRow(
"sum",
"Summary & Outcome",
"summaryOutcome",
"Concise business-friendly summary of what happened, impact, and outcome"
)}
<div class="row">
${selectRow("status2", "Set Final Status", "status", [
"Under Investigation",
"Escalated",
"Closed – Benign",
"Closed – Action Taken",
])}
${selectRow("severity2", "(Optional) Adjust Severity", "severity", [
"Low",
"Medium",
"High",
"Critical",
])}
</div>
`;
    }
    if (s === "review") {
        html = `
<div class="h">Quick Review</div>
<div class="muted">Use the Export buttons below. You can go back to earlier steps to edit.</div>
<div class="hr"></div>
<pre class="small" style="white-space:pre-wrap;background:#0d1118;padding:12px;border-radius:10px;border:1px solid var(--border);">${escapeHtml(
buildMarkdown(formState)
)}</pre>
`;
    }
    $("#wizard").innerHTML = html;

    // special: dynamic findings details block
    if (s === "find") renderFindingsDetail();

    // bind inputs
    $$("#wizard [data-bind]").forEach((el) => {
        el.addEventListener("input", (e) => {
            let val =
                el.type === "checkbox" ? el.checked : el.value;
            setByPath(formState, el.dataset.bind, val);
            if (el.id === "chkRec")
                $("#recWrap").classList.toggle(
                    "hidden",
                    !el.checked
                );
            if (el.id === "chkCli")
                $("#cliWrap").classList.toggle(
                    "hidden",
                    !el.checked
                );
            if (["status2", "severity2"].includes(el.id)) {
            } // already binds
            if (el.id.startsWith("f_")) renderFindingsDetail();
            if (steps[stepIndex].id === "review") {
                renderStep();
            } // live preview
            autosaveDraft();
        });
    });
}

function renderFindingsDetail() {
    const f = formState.findings;
    let segs = [];
    if (f.host) {
        segs.push(`
<div>
<div class="h">Host</div>
<div class="row">
${inputRow("h_name", "Host name", "text", "host.name")}
${inputRow("h_ip", "Host IP", "text", "host.ip")}
</div>
<div class="row">
${inputRow("h_os", "Host OS", "text", "host.os")}
${inputRow("h_type", "Host Type", "text", "host.type")}
</div>
<div class="row">
${inputRow("h_dom", "Domain", "text", "host.domain")}
${inputRow(
    "h_inst",
    "Installation Date",
    "text",
    "host.installDate",
    'placeholder="YYYY-MM-DD"'
)}
</div>
</div>`);
    }
    if (f.user) {
        segs.push(`
<div>
<div class="h">User</div>
<div class="row">
${inputRow("u_user", "Username", "text", "user.username")}
${inputRow("u_ip", "User IP", "text", "user.ip")}
</div>
<div class="row">
${inputRow("u_login", "Last Login", "text", "user.lastLogin")}
${inputRow("u_auth", "Last Authentication", "text", "user.lastAuth")}
</div>
</div>`);
    }
    if (f.files) {
        segs.push(`
<div>
<div class="h">Files</div>
<div class="row">
${inputRow("f_name", "Filename", "text", "files.filename")}
${inputRow("f_hash", "File hash", "text", "files.hash")}
</div>
<div class="row">
${inputRow("f_path", "Filepath", "text", "files.path")}
${inputRow("f_cmd", "CMD", "text", "files.cmd")}
</div>
</div>`);
    }
    if (f.cloud) {
        segs.push(`
<div>
<div class="h">Cloud</div>
${textareaRow(
"cloud_misc",
"Cloud Findings (tenants, apps, scopes, API calls, etc.)",
"cloud",
""
)}
</div>`);
    }
    if (f.transfers) {
        segs.push(`
<div>
<div class="h">Uploads / Downloads</div>
${textareaRow(
"xfer",
"Transfer Details (URLs, sizes, directions, users, devices)",
"transfersDetail",
""
)}
</div>`);
    }
    $("#findingsDetail").innerHTML =
        segs.join("") ||
        `<p class="muted">Pick at least one category above to enter details.</p>`;
    // bind the dynamic fields
    $$("#findingsDetail [data-bind]").forEach((el) => {
        el.addEventListener("input", () => {
            setByPath(
                formState,
                el.dataset.bind,
                el.type === "checkbox" ? el.checked : el.value
            );
            autosaveDraft();
        });
    });
}

/* ---------- navigation ---------- */
$("#prevBtn").onclick = () => {
    stepIndex = Math.max(0, stepIndex - 1);
    renderStep();
    window.scrollTo({ top: 0, behavior: "smooth" });
};
$("#nextBtn").onclick = () => {
    if (stepIndex === 0 && !formState.id) {
        alert("Please enter an Incident ID.");
        return;
    }
    if (stepIndex < steps.length - 1) stepIndex++;
    renderStep();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

/* ---------- drafts ---------- */
function autosaveDraft() {
    localStorage.setItem("irg.draft.v1", JSON.stringify(formState));
}
function loadDraft() {
    try {
        const d = JSON.parse(
            localStorage.getItem("irg.draft.v1") || "null"
        );
        if (d) formState = Object.assign({}, formState, d);
    } catch {}
}
$("#saveDraftBtn").onclick = () => {
    if (!formState.id) {
        alert("Add an Incident ID first.");
        return;
    }
    addToRepo(JSON.parse(JSON.stringify(formState)));
    alert("Saved to Home.");
};

/* ---------- exports ---------- */
function download(filename, text, mime = "text/plain") {
    const blob = new Blob([text], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function nowStamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(
        d.getDate()
    )}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

function buildMarkdown(d) {
    const lines = [];
    lines.push(`# Incident Report`);
    lines.push("");
    lines.push(`**Incident ID:** ${d.id || ""}`);
    lines.push(`**Occurred:** ${d.occurred || ""}`);
    lines.push(`**Severity:** ${d.severity || ""}`);
    lines.push(`**Status:** ${d.status || ""}`);
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
    lines.push(`## Summary and Outcome`);
    lines.push(d.summaryOutcome || "");
    lines.push("");
    lines.push(`## Description`);
    lines.push(d.description || "");
    lines.push("");
    lines.push(`## Findings`);
    if (d.findings.host) {
        lines.push(`**Host**`);
        lines.push(`- Host name: ${d.host.name || ""}`);
        lines.push(`- Host IP: ${d.host.ip || ""}`);
        lines.push(`- Host OS: ${d.host.os || ""}`);
        lines.push(`- Host Type: ${d.host.type || ""}`);
        lines.push(`- Domain: ${d.host.domain || ""}`);
        lines.push(
            `- Installation Date: ${d.host.installDate || ""}`
        );
        lines.push("");
    }
    if (d.findings.user) {
        lines.push(`**User**`);
        lines.push(`- Username: ${d.user.username || ""}`);
        lines.push(`- User IP: ${d.user.ip || ""}`);
        lines.push(`- Last Login: ${d.user.lastLogin || ""}`);
        lines.push(
            `- Last Authentication: ${d.user.lastAuth || ""}`
        );
        lines.push("");
    }
    if (d.findings.files) {
        lines.push(`**Files**`);
        lines.push(`- Filename: ${d.files.filename || ""}`);
        lines.push(`- File hash: ${d.files.hash || ""}`);
        lines.push(`- Filepath: ${d.files.path || ""}`);
        lines.push(`- CMD: ${d.files.cmd || ""}`);
        lines.push("");
    }
    if (d.findings.cloud) {
        lines.push(`**Cloud**`);
        lines.push(d.cloud || "");
        lines.push("");
    }
    if (d.findings.transfers) {
        lines.push(`**Uploads/Downloads**`);
        lines.push(d.transfersDetail || "");
        lines.push("");
    }
    lines.push(`## Evidence`);
    if (d.findings.files) {
        lines.push(`**VirusTotal Checks**`);
        lines.push(`- File Name: ${d.evidence.vt.fileName || ""}`);
        lines.push(`- File Hash: ${d.evidence.vt.fileHash || ""}`);
        lines.push(`- Result: ${d.evidence.vt.result || ""}`);
        lines.push("");
    }
    if (d.findings.user || d.findings.host) {
        lines.push(`**IP VOID Checks**`);
        lines.push(
            `- Host Name: ${d.evidence.ipvoid.hostName || ""}`
        );
        lines.push(`- Host IP: ${d.evidence.ipvoid.hostIp || ""}`);
        lines.push(`- Result: ${d.evidence.ipvoid.result || ""}`);
        lines.push("");
    }
    lines.push(`## Overview`);
    lines.push(d.overview || "");
    lines.push("");
    lines.push(`## Actions Performed`);
    lines.push(d.actions || "");
    lines.push("");
    if (d.includeRecommendations) {
        lines.push(`## Recommendations`);
        lines.push(d.recommendations || "");
        lines.push("");
    }
    if (d.includeClientInfo) {
        lines.push(`## Client Information Required`);
        lines.push(d.clientInfo || "");
        lines.push("");
    }
    return lines.join("\n");
}

function buildDocHtml(md) {
    // Simple MD→HTML (very light) to embed in .doc; we’ll preserve headings & lists
    const esc = (s) =>
        s
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    let html = md
        .replace(/^### (.*)$/gm, "<h3>$1</h3>")
        .replace(/^## (.*)$/gm, "<h2>$1</h2>")
        .replace(/^# (.*)$/gm, "<h1>$1</h1>")
        .replace(/^\*\*(.+?)\*\*/gm, "<b>$1</b>")
        .replace(/^\- (.*)$/gm, "<li>$1</li>")
        .replace(/\n{2,}/g, "\n\n");
    // wrap list items into <ul>
    html = html.replace(/(<li>[\s\S]*?<\/li>)/g, "<ul>$1</ul>");
    // paragraphs
    html = html
        .split("\n")
        .map((line) => {
            if (
                /^<h[1-3]>/.test(line) ||
                /^<ul>/.test(line) ||
                /^<\/ul>/.test(line)
            )
                return line;
            if (!line.trim()) return "<br/>";
            return `<p>${line}</p>`;
        })
        .join("\n");
    return `<!doctype html>
<html><head><meta charset="utf-8">
<style>
body{font-family:Segoe UI, Arial, Helvetica, sans-serif; color:#111; line-height:1.35;}
h1,h2,h3{color:#0f1c46}
ul{margin:0 0 8px 22px}
p{margin:0 0 8px}
.meta p{margin:2px 0}
</style>
</head>
<body>
${html}
</body></html>`;
}

/* buttons */
$("#exportMD").onclick = () => {
    if (!formState.id) {
        alert("Add an Incident ID first.");
        return;
    }
    const md = buildMarkdown(formState);
    download(
        `${formState.id || "incident"}_${nowStamp()}.md`,
        md,
        "text/markdown"
    );
};
$("#exportTXT").onclick = () => {
    if (!formState.id) {
        alert("Add an Incident ID first.");
        return;
    }
    const txt = buildMarkdown(formState)
        .replace(/^#+\s/gm, "")
        .replace(/\*\*/g, "");
    download(
        `${formState.id || "incident"}_${nowStamp()}.txt`,
        txt,
        "text/plain"
    );
};
$("#exportDOC").onclick = () => {
    if (!formState.id) {
        alert("Add an Incident ID first.");
        return;
    }
    const html = buildDocHtml(buildMarkdown(formState));
    // .doc (HTML) opens cleanly in Word
    download(
        `${formState.id || "incident"}_${nowStamp()}.doc`,
        html,
        "application/msword"
    );
};

/* repo export/import */
$("#exportRepo").onclick = () => {
    const repo = loadRepo();
    download(
        `irg-repo-${nowStamp()}.json`,
        JSON.stringify(repo, null, 2),
        "application/json"
    );
};
$("#importRepo").onclick = () => $("#importRepoInput").click();
$("#importRepoInput").addEventListener("change", async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    try {
        const data = JSON.parse(text);
        if (!data.items) throw new Error("Invalid file");
        saveRepo(data);
        renderHome();
        alert("Repository imported.");
    } catch {
        alert("Could not import repository.");
    } finally {
        e.target.value = "";
    }
});
$("#clearRepo").onclick = () => {
    if (confirm("Clear all saved incidents?"))
        saveRepo({ items: [] }), renderHome();
};

/* boot */
function init() {
    loadDraft();
    renderHome();
    buildWizard();
    renderStep();
}
init();