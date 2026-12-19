import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

const base = process.env.TEST_URL || "http://127.0.0.1:3015";
let cookie = "";
async function request(path, options = {}, expected = 200) {
  const res = await fetch(base + path, { ...options, headers: { ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }), Cookie: cookie, Origin: base, ...options.headers }, signal: AbortSignal.timeout(25000) });
  if (res.headers.get("set-cookie")) cookie = res.headers.get("set-cookie").split(";")[0];
  assert.equal(res.status, expected, `${path}: ${res.status} ${expected === res.status ? "" : await res.text()}`);
  return res;
}
let checks = 0;
function pass(name) { checks++; console.log(`PASS ${name}`); }
try {
  const initial = await (await request("/api/workspace")).json();
  assert.equal(initial.profile.name, ""); pass("fresh isolated workspace");
  const learning = await (await request("/api/learning", { method: "POST", body: JSON.stringify({ jobId: "sample-design", skill: "Figma" }) })).json();
  assert.equal(learning.skill, "Figma"); assert.equal(learning.shortcuts.length, 2); assert.equal(new URL(learning.shortcuts.find(s => s.platform === "Udemy").url).searchParams.get("q"), "Figma"); pass("job skill learning and platform search links");
  await request("/api/learning", { method: "POST", body: JSON.stringify({ jobId: "sample-design", skill: "Unlisted skill" }) }, 400); pass("learning rejects skills outside the job requirements");
  await request("/api/learning", { method: "POST", body: JSON.stringify({ jobId: "another-workspaces-job", skill: "Figma" }) }, 404); pass("learning respects workspace job access");
  await request("/api/cv", { method: "POST", body: "{}" }, 422); pass("unconfirmed CV export blocked");
  const profile = { ...initial.profile, name: "Test Candidate", email: "candidate@example.com", city: "Ilorin", headline: "Retail assistant", skills: ["Canva", "Microsoft Excel", "Customer service"], experience: [{ id: "test-exp", title: "Family shop support", organization: "Fictional test shop", dates: "2024–2025", bullets: ["Answered customer questions.", "Recorded stock using Microsoft Excel."] }], education: "Sample training, 2024", confirmed: true, isDemo: true };
  await request("/api/workspace", { method: "PATCH", body: JSON.stringify({ action: "profile", profile }) });
  const persisted = await (await request("/api/workspace")).json(); assert.equal(persisted.profile.name, profile.name); pass("profile confirmation and SQLite persistence");
  const pdf = await request("/api/cv", { method: "POST", body: JSON.stringify({ jobId: "sample-support" }) });
  assert.match(pdf.headers.get("content-type"), /application\/pdf/); const bytes = Buffer.from(await pdf.arrayBuffer()); assert.equal(bytes.subarray(0, 5).toString(), "%PDF-"); assert.ok(bytes.length > 1500); await writeFile("/private/tmp/talentkwara-test-cv.pdf", bytes); pass("real PDF CV generation");
  const afterExport = await (await request("/api/workspace")).json();
  assert.equal(afterExport.cvExports.length, 1); assert.equal(afterExport.cvExports[0].profile.name, profile.name);
  await request("/api/cv", { method: "POST", body: JSON.stringify({ versionId: afterExport.cvExports[0].id }) });
  const afterRepeat = await (await request("/api/workspace")).json(); assert.equal(afterRepeat.cvExports.length, 1); pass("saved CV snapshot and repeat download without duplicate history");
  const form = new FormData(); form.append("file", new Blob([bytes], { type: "application/pdf" }), "test-cv.pdf");
  const parsed = await (await request("/api/profile/parse", { method: "POST", body: form })).json();
  assert.ok(parsed.rawText.includes("Test Candidate")); assert.ok(parsed.rawText.includes("Sample candidate")); assert.ok(parsed.profile.skills.includes("Microsoft Excel")); assert.equal(parsed.profile.confirmed, false); pass("PDF extraction, sample disclosure and unconfirmed profile draft");
  const text = "Role: Retail Assistant\nCompany: Fictional smoke-test employer\nLocation: Ilorin, Kwara\nSkills: Microsoft Excel, customer service\nSalary: Not stated\nHow to apply: Send CV to hiring@example.com\nDeadline: 2027-01-31";
  const imported = await (await request("/api/opportunities", { method: "POST", body: JSON.stringify({ text }) })).json();
  assert.equal(imported.leads[0].status, "needs_review"); assert.equal(imported.leads[0].applicationDestination, "hiring@example.com"); pass("vacancy import with exact email and review status");
  const published = await (await request("/api/opportunities", { method: "PATCH", body: JSON.stringify({ id: imported.leads[0].id, opportunity: imported.leads[0] }) })).json();
  assert.equal(published.job.reviewStatus, "candidate_reviewed"); assert.equal(published.job.status, "unknown"); assert.equal(published.job.isDemo, true); pass("reviewed sample stays labelled and availability stays unknown");
  await request("/api/workspace", { method: "PATCH", body: JSON.stringify({ action: "application", application: { jobId: published.job.id, status: "preparing", notes: "Test note" } }) });
  const tracked = await (await request("/api/workspace")).json(); assert.equal(tracked.applications[0].notes, "Test note"); pass("application stage and notes persistence");
  const other = await fetch(base + "/api/workspace"); assert.equal((await other.json()).profile.name, ""); pass("separate browser workspace isolation");
  await request("/api/workspace", { method: "PATCH", headers: { Origin: "https://other.example" }, body: JSON.stringify({ action: "profile", profile }) }, 403); pass("cross-origin mutation blocked");
  const noVacancy = await (await request("/api/opportunities", { method: "POST", body: JSON.stringify({ text: "Here are general tips for writing a better professional curriculum vitae." }) })).json(); assert.equal(noVacancy.leads.length, 0); pass("general advice does not become a vacancy");
  await request("/api/opportunities", { method: "POST", body: JSON.stringify({ url: "https://127.0.0.1/internal" }) }, 400); pass("private-network source blocked");
  const stats = await (await request("/api/workspace/stats")).json();
  assert.equal(stats.totalCvExports, 1); assert.equal(stats.totalApplications, 1); pass("impact stats from recorded workspace actions");
  const kwara = await (await request("/api/kwara", { method: "POST", body: JSON.stringify({ type: "extract_skills", data: { text: "I did stock counting in a family shop." } }) })).json();
  assert.ok(kwara.skills.includes("Stock management")); pass("Kwara phrase mapping");
  const exportText = await (await request("/api/export", { method: "POST", body: JSON.stringify({ type: "linkedin" }) })).json();
  assert.ok(exportText.content.includes("Test Candidate")); pass("LinkedIn text export uses saved profile");
  const letter = await (await request("/api/export", { method: "POST", body: JSON.stringify({ type: "cover-letter", jobId: "sample-support" }) })).json();
  assert.ok(letter.content.includes("Test Candidate")); pass("cover letter from confirmed facts");
  const bundle = await (await request("/api/export", { method: "POST", body: JSON.stringify({ type: "all-in-one", jobId: "sample-support" }) })).json();
  assert.equal(bundle.pdfAvailable, true); assert.ok(bundle.linkedIn); pass("combined export manifest");
  const agent = await (await request("/api/agents", { method: "POST", body: JSON.stringify({ type: "job_matcher", input: { jobId: "sample-support" } }) })).json();
  assert.equal(agent.status, "completed"); assert.ok(agent.output.breakdown.length); pass("workspace-scoped matching agent");
  const skillAgent = await (await request("/api/agents", { method: "POST", body: JSON.stringify({ type: "skill_analyst", input: { jobId: "sample-support" } }) })).json();
  assert.equal(skillAgent.status, "completed"); pass("skill evidence agent");
  const interviewAgent = await (await request("/api/agents", { method: "POST", body: JSON.stringify({ type: "interview_preparer", input: { jobId: "sample-support" } }) })).json();
  assert.equal(interviewAgent.status, "completed"); pass("guided interview preparation agent");
  const learningAgent = await (await request("/api/agents", { method: "POST", body: JSON.stringify({ type: "learning_recommender", input: { jobId: "sample-support", skill: "Customer service" } }) })).json();
  assert.equal(learningAgent.status, "completed"); pass("learning recommendation agent");
  const history = await (await request("/api/agents")).json(); assert.equal(history.history[0].id, learningAgent.id); pass("agent run history");
  console.log(`\n${checks} smoke checks passed.`);
} finally {
  if (cookie) await request("/api/workspace", { method: "DELETE" });
}
