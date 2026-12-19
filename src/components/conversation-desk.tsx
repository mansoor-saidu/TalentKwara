"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  BriefcaseBusiness,
  Check,
  Clipboard,
  Download,
  FileText,
  Link2,
  LoaderCircle,
  RotateCcw,
  Send,
  Sparkles,
  Upload,
  UserRound,
} from "lucide-react";
import { applicationMessage, tailorProfile } from "@/lib/cv";
import { demoJobs, sampleProfile } from "@/lib/demo";
import { learningShortcuts, learningSkills, type LearningResponse } from "@/lib/learning";
import { canonical, matchJob, rankJobs } from "@/lib/matching";
import {
  emptyProfile,
  readiness,
  type Application,
  type ConversationFlow,
  type ConversationRecord,
  type ConversationTurn,
  type Job,
  type Lead,
  type Opportunity,
  type Profile,
} from "@/lib/schemas";
import "./conversation-desk.css";

const SKILL_GROUPS = [
  { label: "What you can do", items: ["Customer service", "Content creation", "Stock management", "Copywriting", "Scheduling", "Bookkeeping", "Sales"] },
  { label: "Tools and technology you have used", items: ["Canva", "Microsoft Excel", "Instagram", "Google Workspace", "Figma", "React", "TypeScript"] },
] as const;

const KWARA_TOWNS = ["Ilorin", "Offa", "Omu-Aran", "Jebba", "Lafiagi", "Remote in Nigeria"];

const SAMPLE_WHATSAPP_POST = `Role: Retail Operations Assistant
Company: Fictional Ilorin Mart (sample text)
Location: Taiwo Road, Ilorin, Kwara
Work mode: Onsite
Skills: Microsoft Excel, Customer service, Stock management
Salary: N95,000 per month
How to apply: Send CV to careers@example.com with subject Retail Operations Assistant
Deadline: 2027-03-31`;

const PRACTICAL_PROJECTS: Record<string, string> = {
  "microsoft excel":
    "Build a three-sheet workbook (daily sales, stock count, and monthly summary with SUMIF and basic charts) you can cite under Projects.",
  figma:
    "Recreate two clean mobile screens and one social flyer frame with reusable text styles and export a shareable view link.",
  canva:
    "Design a three-post campaign set for a local shop (announcement, price card, and customer FAQ) in consistent brand colours.",
  "customer service":
    "Write three short reply templates for delayed delivery, refund policy, and product inquiry, keeping tone calm and specific.",
  react:
    "Ship a small accessible filterable directory with keyboard navigation and zero console errors.",
  typescript:
    "Type an API response and form state cleanly with strict mode enabled and zero any escapes.",
};

export type ConversationAdapter = {
  mode: "home" | "workspace";
  isAuthenticated: boolean;
  userEmail?: string | null;
  profile: Profile;
  jobs: Job[];
  leads: Lead[];
  applications: Application[];
  targetJob: Job | null;
  onSelectTargetJob?: (job: Job | null) => void;
  onSaveProfile: (profile: Profile) => Promise<void>;
  onParseProfile: (input: { text?: string; file?: File }) => Promise<{
    profile: Profile;
    questions: string[];
    evidence: { field: string; quote: string }[];
    rawText: string;
    mode: string;
  }>;
  onImproveWording?: (profile: Profile) => Promise<{
    suggestions: { experienceId: string; original: string; proposed: string; reason: string }[];
    questions: string[];
    mode?: string;
  }>;
  onImportOpportunity: (input: { text?: string; url?: string; file?: File }) => Promise<{
    leads: Lead[];
    warnings: string[];
    mode: string;
  }>;
  onPublishLead: (leadId: string, opportunity: Opportunity) => Promise<Job>;
  onSaveApplication: (jobId: string, status: Application["status"], notes: string) => Promise<void>;
  onFindLearning: (jobId: string, skill: string) => Promise<LearningResponse>;
  onDownloadCv?: (jobId?: string) => Promise<void>;
  onPersistConversation?: (record: Omit<ConversationRecord, "id" | "updatedAt">) => Promise<void>;
  onOpenWorkspace?: (flow?: ConversationFlow, jobId?: string | null) => void;
  onRequestSignIn?: () => void;
};

const FLOW_META: { id: ConversationFlow; label: string; icon: typeof UserRound }[] = [
  { id: "profile", label: "Build profile", icon: UserRound },
  { id: "import", label: "Import vacancy", icon: Link2 },
  { id: "tailor", label: "Tailor CV", icon: FileText },
  { id: "apply", label: "Prepare application", icon: Send },
  { id: "learn", label: "Close skill gap", icon: BookOpen },
];

function makeTurn(speaker: "desk" | "you", text: string, note?: string): ConversationTurn {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    speaker,
    text,
    note,
    at: new Date().toISOString(),
  };
}

export function ConversationalDesk({
  adapter,
  initialFlow = "profile",
  compact = false,
  showFlowTabs = true,
}: {
  adapter: ConversationAdapter;
  initialFlow?: ConversationFlow;
  compact?: boolean;
  showFlowTabs?: boolean;
}) {
  const uid = useId();
  const logRef = useRef<HTMLDivElement | null>(null);
  const cvFileRef = useRef<HTMLInputElement | null>(null);
  const mediaFileRef = useRef<HTMLInputElement | null>(null);

  const [flow, setFlow] = useState<ConversationFlow>(initialFlow);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Profile conversational state
  const [draft, setDraft] = useState<Profile>(() => structuredClone(adapter.profile || emptyProfile));
  const [profileStep, setProfileStep] = useState<number>(() =>
    adapter.profile.name ? (adapter.profile.confirmed ? 6 : 3) : 0,
  );
  const [profileTurns, setProfileTurns] = useState<ConversationTurn[]>(() => [
    makeTurn(
      "desk",
      adapter.profile.name
        ? `Welcome back, ${adapter.profile.name}. Let us review or sharpen your profile one step at a time.`
        : "Welcome to the Career Desk. We build truthful CVs from real work, formal or informal.",
    ),
  ]);
  const [pasteNotes, setPasteNotes] = useState("");
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [customSkill, setCustomSkill] = useState("");
  const [expTitle, setExpTitle] = useState(() => adapter.profile.experience[0]?.title || "");
  const [expOrg, setExpOrg] = useState(() => adapter.profile.experience[0]?.organization || "");
  const [expDates, setExpDates] = useState(() => adapter.profile.experience[0]?.dates || "");
  const [expLines, setExpLines] = useState(
    () => adapter.profile.experience[0]?.bullets.join("\n") || "",
  );
  const [roleInput, setRoleInput] = useState(() => adapter.profile.targetRoles.join(", "));
  const [truthChecked, setTruthChecked] = useState(() => adapter.profile.confirmed);

  // Import conversational state
  const [importStep, setImportStep] = useState<0 | 1 | 2 | 3>(0);
  const [importTurns, setImportTurns] = useState<ConversationTurn[]>(() => [
    makeTurn(
      "desk",
      "Bring a WhatsApp message, web link, or recruitment flyer. We extract only what is written and check every detail with you.",
    ),
  ]);
  const [importMode, setImportMode] = useState<"text" | "url">("text");
  const [importText, setImportText] = useState("");
  const [importUrl, setImportUrl] = useState("");
  const [activeLead, setActiveLead] = useState<Lead | null>(null);
  const [leadSkillInput, setLeadSkillInput] = useState("");
  const [publishedJob, setPublishedJob] = useState<Job | null>(null);

  // Shared job selection for tailor / apply / learn
  const availableJobs = adapter.jobs.length ? adapter.jobs : demoJobs;
  const ranked = useMemo(() => rankJobs(draft.confirmed ? draft : adapter.profile, availableJobs), [
    draft,
    adapter.profile,
    availableJobs,
  ]);
  const [selectedJobId, setSelectedJobId] = useState<string>(
    () => adapter.targetJob?.id || availableJobs[0]?.id || "sample-social",
  );
  const activeJob = useMemo(
    () => availableJobs.find((j) => j.id === selectedJobId) || availableJobs[0] || null,
    [availableJobs, selectedJobId],
  );
  const activeMatch = useMemo(
    () => (activeJob ? matchJob(draft.confirmed ? draft : adapter.profile, activeJob) : null),
    [draft, adapter.profile, activeJob],
  );

  // Tailor conversational state
  const [tailorStep, setTailorStep] = useState<0 | 1 | 2 | 3>(0);
  const [tailorTurns, setTailorTurns] = useState<ConversationTurn[]>(() => [
    makeTurn(
      "desk",
      "Pick a role and we will move your strongest relevant proof to the top without inventing skills.",
    ),
  ]);
  const [claimedGapSkill, setClaimedGapSkill] = useState("");
  const [claimedGapProof, setClaimedGapProof] = useState("");
  const [tailorReviewed, setTailorReviewed] = useState(false);

  // Apply conversational state
  const [applyStep, setApplyStep] = useState<0 | 1 | 2 | 3>(0);
  const [applyTurns, setApplyTurns] = useState<ConversationTurn[]>(() => [
    makeTurn(
      "desk",
      "Let us prepare your application message, attachment check, and tracking note before you send anything yourself.",
    ),
  ]);
  const [personalLine, setPersonalLine] = useState("");
  const [messageText, setMessageText] = useState("");
  const [checkedDocs, setCheckedDocs] = useState<string[]>([]);
  const [applyStage, setApplyStage] = useState<Application["status"]>("preparing");
  const [applyNotes, setApplyNotes] = useState("");

  // Learn conversational state
  const [learnStep, setLearnStep] = useState<0 | 1 | 2>(0);
  const [learnTurns, setLearnTurns] = useState<ConversationTurn[]>(() => [
    makeTurn(
      "desk",
      "Choose an opportunity and one missing or priority skill. We will pair verified search links with a practical proof task.",
    ),
  ]);
  const [learnSkill, setLearnSkill] = useState("");
  const [learnPace, setLearnPace] = useState("30 minutes a day");
  const [learningData, setLearningData] = useState<LearningResponse | null>(null);

  useEffect(() => {
    setFlow(initialFlow);
  }, [initialFlow]);

  useEffect(() => {
    if (adapter.targetJob?.id) {
      setSelectedJobId(adapter.targetJob.id);
    }
  }, [adapter.targetJob?.id]);

  useEffect(() => {
    if (adapter.profile.name && !draft.name) {
      setDraft(structuredClone(adapter.profile));
      setExpTitle(adapter.profile.experience[0]?.title || "");
      setExpOrg(adapter.profile.experience[0]?.organization || "");
      setExpDates(adapter.profile.experience[0]?.dates || "");
      setExpLines(adapter.profile.experience[0]?.bullets.join("\n") || "");
      setRoleInput(adapter.profile.targetRoles.join(", "));
      setTruthChecked(adapter.profile.confirmed);
    }
  }, [adapter.profile, draft.name]);

  const activeTurns =
    flow === "profile"
      ? profileTurns
      : flow === "import"
        ? importTurns
        : flow === "tailor"
          ? tailorTurns
          : flow === "apply"
            ? applyTurns
            : learnTurns;

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [activeTurns.length, flow]);

  function switchFlow(next: ConversationFlow) {
    setError("");
    setStatusMsg("");
    setFlow(next);
  }

  async function persistSession(
    targetFlow: ConversationFlow,
    turns: ConversationTurn[],
    state: Record<string, unknown>,
    done = false,
  ) {
    if (!adapter.onPersistConversation) return;
    await adapter
      .onPersistConversation({
        flow: targetFlow,
        jobId: activeJob?.id || null,
        messages: turns.slice(-40),
        state,
        status: done ? "done" : "active",
      })
      .catch(() => null);
  }

  // -------------------------------------------------------------------------
  // Flow 1: Profile handlers
  // -------------------------------------------------------------------------
  async function handleCvUploadOrPaste(file?: File) {
    setError("");
    setBusy(true);
    try {
      const res = await adapter.onParseProfile(file ? { file } : { text: pasteNotes });
      const merged: Profile = {
        ...draft,
        ...res.profile,
        state: res.profile.state || "Kwara",
        country: res.profile.country || "Nigeria",
        confirmed: false,
      };
      setDraft(merged);
      if (merged.experience[0]) {
        setExpTitle(merged.experience[0].title);
        setExpOrg(merged.experience[0].organization);
        setExpDates(merged.experience[0].dates);
        setExpLines(merged.experience[0].bullets.join("\n"));
      }
      const detected = [
        merged.name ? `name (${merged.name})` : "",
        merged.skills.length ? `${merged.skills.length} skills` : "",
        merged.email ? "email" : "",
      ]
        .filter(Boolean)
        .join(", ");
      const nextStep = !merged.name ? 1 : !merged.city || !(merged.email || merged.phone) ? 2 : 3;
      const nextTurns = [
        ...profileTurns,
        makeTurn("you", file ? `Uploaded ${file.name}` : "Shared rough CV notes"),
        makeTurn(
          "desk",
          detected
            ? `Extracted ${detected}. Let us confirm what is missing before anything goes on your CV.`
            : "Read your text. Let us fill in your core facts one question at a time.",
          res.questions[0],
        ),
      ];
      setProfileTurns(nextTurns);
      setProfileStep(nextStep);
      setShowPasteBox(false);
      await persistSession("profile", nextTurns, { step: nextStep });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function loadSampleIntoConversation() {
    setError("");
    setBusy(true);
    try {
      const copy = structuredClone(sampleProfile);
      setDraft(copy);
      setExpTitle(copy.experience[0]?.title || "");
      setExpOrg(copy.experience[0]?.organization || "");
      setExpDates(copy.experience[0]?.dates || "");
      setExpLines(copy.experience[0]?.bullets.join("\n") || "");
      setRoleInput(copy.targetRoles.join(", "));
      setTruthChecked(true);
      await adapter.onSaveProfile(copy);
      const nextTurns = [
        ...profileTurns,
        makeTurn("you", "Try the sample candidate profile"),
        makeTurn(
          "desk",
          "Loaded Amina Yusuf (illustrative Ilorin candidate). Every detail is marked sample; replace with your own facts before applying.",
        ),
      ];
      setProfileTurns(nextTurns);
      setProfileStep(6);
      await persistSession("profile", nextTurns, { step: 6, sample: true }, true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitProfileStep() {
    setError("");
    if (profileStep === 1) {
      if (!draft.name.trim()) {
        setError("Enter your full name as it should appear on your CV.");
        return;
      }
      const turns = [
        ...profileTurns,
        makeTurn("you", draft.name.trim()),
        makeTurn("desk", `Good to meet you, ${draft.name.trim().split(" ")[0]}. Where are you based, and how can an employer reach you?`),
      ];
      setProfileTurns(turns);
      setProfileStep(2);
      await persistSession("profile", turns, { step: 2 });
      return;
    }

    if (profileStep === 2) {
      if (!draft.city.trim()) {
        setError("Pick or enter your town or city.");
        return;
      }
      if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
        setError("Check your email format, or leave email blank and use your phone number.");
        return;
      }
      if (!draft.email.trim() && !draft.phone.trim()) {
        setError("Add an email address or phone number so employers can reply.");
        return;
      }
      const turns = [
        ...profileTurns,
        makeTurn("you", `${draft.city}, ${draft.email || draft.phone}`),
        makeTurn("desk", "Which skills or tools have you actually used? Tap all that apply or add your own."),
      ];
      setProfileTurns(turns);
      setProfileStep(3);
      await persistSession("profile", turns, { step: 3 });
      return;
    }

    if (profileStep === 3) {
      if (!draft.skills.length) {
        setError("Choose at least one skill you can stand behind.");
        return;
      }
      const turns = [
        ...profileTurns,
        makeTurn("you", draft.skills.join(", ")),
        makeTurn(
          "desk",
          "Tell me one real piece of work where you used those skills. Family shop work, SIWES, NYSC, freelance, or formal jobs all count.",
        ),
      ];
      setProfileTurns(turns);
      setProfileStep(4);
      await persistSession("profile", turns, { step: 4 });
      return;
    }

    if (profileStep === 4) {
      const bullets = expLines
        .split("\n")
        .map((b) => b.trim())
        .filter(Boolean);
      const updatedExp =
        expTitle.trim() || bullets.length
          ? [
              {
                id: draft.experience[0]?.id || "exp-1",
                title: expTitle.trim() || "Practical experience",
                organization: expOrg.trim(),
                dates: expDates.trim(),
                bullets,
              },
              ...draft.experience.slice(1),
            ]
          : draft.experience;
      setDraft((d) => ({ ...d, experience: updatedExp }));
      const turns = [
        ...profileTurns,
        makeTurn(
          "you",
          expTitle.trim()
            ? `${expTitle.trim()}${expOrg.trim() ? ` at ${expOrg.trim()}` : ""}`
            : "Skipped formal role entry for now",
        ),
        makeTurn("desk", "Add your education or training, and your NYSC status if applicable."),
      ];
      setProfileTurns(turns);
      setProfileStep(5);
      await persistSession("profile", turns, { step: 5 });
      return;
    }

    if (profileStep === 5) {
      const turns = [
        ...profileTurns,
        makeTurn("you", draft.education.trim() || `NYSC: ${draft.nysc}`),
        makeTurn(
          "desk",
          "Final question: name the roles you want next and confirm that every fact is accurate.",
        ),
      ];
      setProfileTurns(turns);
      setProfileStep(6);
      await persistSession("profile", turns, { step: 6 });
      return;
    }

    if (profileStep === 6) {
      if (!draft.name.trim() || !draft.skills.length) {
        setError("Your profile needs a name and at least one skill before confirming.");
        return;
      }
      if (!truthChecked) {
        setError("Tick the accuracy confirmation box so we can score matches and build your CV.");
        return;
      }
      setBusy(true);
      try {
        const targetRoles = roleInput
          .split(",")
          .map((r) => r.trim())
          .filter(Boolean)
          .slice(0, 10);
        const headline =
          draft.headline.trim() ||
          targetRoles[0] ||
          `${draft.skills.slice(0, 2).join(" & ")} candidate`;
        const finalProfile: Profile = {
          ...draft,
          name: draft.name.trim(),
          email: draft.email.trim(),
          phone: draft.phone.trim(),
          city: draft.city.trim(),
          headline,
          targetRoles,
          confirmed: true,
        };
        setDraft(finalProfile);
        await adapter.onSaveProfile(finalProfile);
        const top = rankJobs(finalProfile, availableJobs)[0];
        const turns = [
          ...profileTurns,
          makeTurn("you", "Confirmed and saved my profile"),
          makeTurn(
            "desk",
            top
              ? `Saved. Your top current match is ${top.job.title} at ${top.job.company} (${top.score}/100 fit).`
              : "Saved your confirmed profile.",
          ),
        ];
        setProfileTurns(turns);
        setStatusMsg(
          adapter.isAuthenticated
            ? "Saved directly to your Supabase profile."
            : "Saved in this browser. Sign in anytime to sync it to your Supabase account.",
        );
        await persistSession("profile", turns, { step: 6, confirmed: true }, true);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Flow 2: Import handlers
  // -------------------------------------------------------------------------
  async function handleImportSource(file?: File, sampleText?: string) {
    setError("");
    setBusy(true);
    try {
      const payload = file
        ? { file }
        : importMode === "url" && !sampleText
          ? { url: importUrl.trim() }
          : { text: (sampleText ?? importText).trim() };
      const res = await adapter.onImportOpportunity(payload);
      if (!res.leads.length) {
        setError(res.warnings[0] || "No explicit vacancy announcement was found in that source.");
        return;
      }
      const first = structuredClone(res.leads[0]);
      setActiveLead(first);
      const turns = [
        ...importTurns,
        makeTurn(
          "you",
          file
            ? `Uploaded ${file.name}`
            : sampleText
              ? "Loaded sample WhatsApp vacancy post"
              : importMode === "url"
                ? `Imported ${importUrl.trim()}`
                : "Pasted vacancy text",
        ),
        makeTurn(
          "desk",
          `Found "${first.title}" at ${first.company}. Check the role title, employer, and location against your source first.`,
          res.warnings[0],
        ),
      ];
      setImportTurns(turns);
      setImportStep(1);
      await persistSession("import", turns, { step: 1, leadId: first.id });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function advanceImportReview() {
    if (!activeLead) return;
    setError("");
    if (importStep === 1) {
      if (!activeLead.title.trim() || !activeLead.company.trim()) {
        setError("Enter both the job title and employer name.");
        return;
      }
      const turns = [
        ...importTurns,
        makeTurn("you", `${activeLead.title} at ${activeLead.company} (${activeLead.location})`),
        makeTurn(
          "desk",
          "Now verify the required skills and closing date so your fit score reflects what the post actually asked for.",
        ),
      ];
      setImportTurns(turns);
      setImportStep(2);
      return;
    }

    if (importStep === 2) {
      const turns = [
        ...importTurns,
        makeTurn(
          "you",
          activeLead.requiredSkills.length
            ? `Skills: ${activeLead.requiredSkills.join(", ")}`
            : "No specific tool keywords listed",
        ),
        makeTurn(
          "desk",
          "Last check: confirm how candidates apply and the exact email or link. Never pay any fee to apply.",
        ),
      ];
      setImportTurns(turns);
      setImportStep(3);
      return;
    }

    if (importStep === 3) {
      setBusy(true);
      try {
        const job = await adapter.onPublishLead(activeLead.id, activeLead);
        setPublishedJob(job);
        setSelectedJobId(job.id);
        adapter.onSelectTargetJob?.(job);
        const m = matchJob(draft.confirmed ? draft : adapter.profile, job);
        const turns = [
          ...importTurns,
          makeTurn("you", "Verified and added to my opportunities"),
          makeTurn(
            "desk",
            draft.confirmed || adapter.profile.confirmed
              ? `Added ${job.title}. Your current profile fit is ${m.score}/100 (${m.label.toLowerCase()}).`
              : `Added ${job.title} to your workspace. Confirm your profile next to see your exact skill fit.`,
          ),
        ];
        setImportTurns(turns);
        setStatusMsg("Vacancy verified and saved to your opportunities.");
        await persistSession("import", turns, { step: 3, jobId: job.id }, true);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Flow 3: Tailor handlers
  // -------------------------------------------------------------------------
  async function handleAddGapProof() {
    if (!claimedGapSkill || !claimedGapProof.trim()) {
      setError("Write one short sentence describing what you actually did with that skill.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const base = draft.confirmed ? structuredClone(draft) : structuredClone(adapter.profile);
      const nextSkills = base.skills.some((s) => canonical(s) === canonical(claimedGapSkill))
        ? base.skills
        : [...base.skills, claimedGapSkill];
      const nextExp = base.experience.length
        ? [
            {
              ...base.experience[0],
              bullets: [...base.experience[0].bullets, claimedGapProof.trim()],
            },
            ...base.experience.slice(1),
          ]
        : [
            {
              id: "exp-1",
              title: "Practical work",
              organization: "",
              dates: "",
              bullets: [claimedGapProof.trim()],
            },
          ];
      const updated: Profile = {
        ...base,
        skills: nextSkills,
        experience: nextExp,
        confirmed: Boolean(base.name.trim()),
      };
      setDraft(updated);
      await adapter.onSaveProfile(updated);
      const turns = [
        ...tailorTurns,
        makeTurn("you", `Added ${claimedGapSkill}: "${claimedGapProof.trim()}"`),
        makeTurn("desk", `Recorded ${claimedGapSkill} with your real example and updated your fit score.`),
      ];
      setTailorTurns(turns);
      setClaimedGapSkill("");
      setClaimedGapProof("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // -------------------------------------------------------------------------
  // Flow 4: Apply handlers
  // -------------------------------------------------------------------------
  function startApplyForJob(job: Job) {
    setSelectedJobId(job.id);
    adapter.onSelectTargetJob?.(job);
    const p = draft.confirmed ? draft : adapter.profile;
    const baseMsg = applicationMessage(p, job);
    setMessageText(baseMsg);
    setCheckedDocs([]);
    const turns = [
      ...applyTurns,
      makeTurn("you", `Prepare application for ${job.title} at ${job.company}`),
      makeTurn(
        "desk",
        `Drafted an honest cover note for ${job.company} using only your confirmed skills. Add one personal line if you like.`,
      ),
    ];
    setApplyTurns(turns);
    setApplyStep(1);
  }

  async function savePreparedApplication() {
    if (!activeJob) return;
    setError("");
    setBusy(true);
    try {
      await adapter.onSaveApplication(activeJob.id, applyStage, applyNotes.trim());
      const turns = [
        ...applyTurns,
        makeTurn("you", `Marked ${activeJob.title} as ${applyStage}`),
        makeTurn(
          "desk",
          `Saved under My applications (${applyStage}). Submit your CV directly to the employer when you are ready.`,
        ),
      ];
      setApplyTurns(turns);
      setApplyStep(3);
      setStatusMsg("Application stage and notes saved.");
      await persistSession("apply", turns, { jobId: activeJob.id, status: applyStage }, true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // -------------------------------------------------------------------------
  // Flow 5: Learn handlers
  // -------------------------------------------------------------------------
  async function fetchSkillPlan(skillToLoad: string) {
    if (!activeJob || !skillToLoad) return;
    setError("");
    setBusy(true);
    try {
      const res = await adapter.onFindLearning(activeJob.id, skillToLoad);
      setLearningData(res);
      const turns = [
        ...learnTurns,
        makeTurn("you", `Learn ${skillToLoad} (${learnPace})`),
        makeTurn(
          "desk",
          res.resources.length
            ? `Found ${res.resources.length} verified learning links for ${res.skill}, plus a practical build task.`
            : `Prepared direct YouTube and Udemy searches for ${res.skill} alongside a practical task you can complete at ${learnPace.toLowerCase()}.`,
        ),
      ];
      setLearnTurns(turns);
      setLearnStep(2);
      await persistSession("learn", turns, { jobId: activeJob.id, skill: res.skill }, true);
    } catch (e) {
      // Fallback to deterministic shortcuts if offline
      setLearningData({
        skill: skillToLoad,
        resources: [],
        shortcuts: learningShortcuts(skillToLoad),
        mode: "shortcuts",
        notices: ["Using direct platform search shortcuts."],
        searchedAt: null,
      });
      setLearnStep(2);
    } finally {
      setBusy(false);
    }
  }

  const profileProgress = readiness(draft);
  const currentProfile = draft.confirmed ? draft : adapter.profile.confirmed ? adapter.profile : draft;
  const tailoredPreview = useMemo(
    () => tailorProfile(currentProfile, activeJob || undefined),
    [currentProfile, activeJob],
  );
  const jobSkillsForLearning = useMemo(
    () => (activeJob ? learningSkills(currentProfile, activeJob) : []),
    [currentProfile, activeJob],
  );

  return (
    <div className={`conv-desk ${compact ? "conv-desk-compact" : ""}`}>
      <div className="conv-header">
        {showFlowTabs ? (
          <div className="conv-flow-tabs" role="tablist" aria-label="Conversational career flows">
            {FLOW_META.map((item) => {
              const Icon = item.icon;
              const selected = flow === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className="conv-flow-tab"
                  onClick={() => switchFlow(item.id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="conv-progress-meta">
            <span>Guided intake</span>
          </div>
        )}

        <div className="conv-progress-meta">
          <span className="num">{profileProgress}% ready</span>
          <span className="conv-meter" aria-hidden="true">
            <span
              className="conv-meter-fill"
              style={{ transform: `scaleX(${Math.max(0.06, profileProgress / 100)})` }}
            />
          </span>
        </div>
      </div>

      {activeTurns.length > 0 && (
        <div
          ref={logRef}
          className="conv-log"
          role="log"
          aria-live="polite"
          aria-label="Career Desk conversation"
        >
          {(compact ? activeTurns.slice(-2) : activeTurns).map((turn) => (
            <div
              key={turn.id}
              className={`conv-turn ${turn.speaker === "you" ? "conv-turn-you" : "conv-turn-desk"}`}
            >
              <span className="conv-speaker">{turn.speaker === "you" ? "You" : "Career Desk"}</span>
              <div className="conv-line">{turn.text}</div>
              {turn.note && <span className="conv-note">{turn.note}</span>}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="conv-error" role="alert">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="conv-status" role="status">
          {statusMsg}
        </div>
      )}

      <div className="conv-stage">
        {/* =============================================================== */}
        {/* FLOW 1: PROFILE / CV INTAKE                                     */}
        {/* =============================================================== */}
        {flow === "profile" && profileStep === 0 && (
          <fieldset className="conv-fieldset">
            <legend className="conv-question">How would you like to begin your CV?</legend>
            <input
              ref={cvFileRef}
              id={`${uid}-cv-upload`}
              type="file"
              accept=".pdf,.docx,.txt"
              tabIndex={-1}
              aria-hidden="true"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleCvUploadOrPaste(f);
                e.currentTarget.value = "";
              }}
            />
            <div className="conv-choices">
              <button
                type="button"
                className={`conv-btn ${compact ? "conv-btn-secondary" : "conv-btn-primary"}`}
                disabled={busy}
                onClick={() => {
                  setProfileTurns((t) => [
                    ...t,
                    makeTurn("you", "Answer step by step"),
                    makeTurn("desk", "First, what is your full name as it should appear on your CV?"),
                  ]);
                  setProfileStep(1);
                }}
              >
                <Sparkles size={16} aria-hidden="true" />
                <span>Answer step by step</span>
              </button>
              <button
                type="button"
                className="conv-btn conv-btn-secondary"
                disabled={busy}
                onClick={() => cvFileRef.current?.click()}
              >
                {busy ? (
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                ) : (
                  <Upload size={16} aria-hidden="true" />
                )}
                <span>Upload CV (PDF or DOCX)</span>
              </button>
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                disabled={busy}
                onClick={() => setShowPasteBox((v) => !v)}
              >
                <span>Paste notes</span>
              </button>
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                disabled={busy}
                onClick={() => void loadSampleIntoConversation()}
              >
                <span>Sample profile</span>
              </button>
            </div>

            {showPasteBox && (
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-paste-cv`}>
                  Paste your existing CV text or a short bio
                </label>
                <textarea
                  id={`${uid}-paste-cv`}
                  name="cv_notes"
                  className="conv-textarea"
                  value={pasteNotes}
                  onChange={(e) => setPasteNotes(e.target.value)}
                  placeholder="Example: Amina Yusuf, Ilorin. Managed Instagram posts in Canva and tracked shop stock in Excel."
                />
                <div className="conv-actions">
                  <span className="conv-hint">Only explicit facts are extracted.</span>
                  <button
                    type="button"
                    className="conv-btn conv-btn-primary"
                    disabled={busy}
                    onClick={() => void handleCvUploadOrPaste()}
                  >
                    <span>Extract facts</span>
                  </button>
                </div>
              </div>
            )}
          </fieldset>
        )}

        {flow === "profile" && profileStep === 1 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitProfileStep();
            }}
            className="conv-field"
          >
            <label className="conv-label" htmlFor={`${uid}-full-name`}>
              Full name for your CV
            </label>
            <div className="conv-inline-bar">
              <input
                id={`${uid}-full-name`}
                name="name"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                required
                className="conv-input"
                value={draft.name}
                onChange={(e) => {
                  setError("");
                  setDraft((d) => ({ ...d, name: e.target.value, confirmed: false }));
                }}
                placeholder="e.g. Ibrahim Abdulrazaq"
              />
              <button type="submit" className="conv-btn conv-btn-primary">
                <span>Continue</span>
              </button>
            </div>
            <div className="conv-actions-start">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setProfileStep(0)}
              >
                <span>Back</span>
              </button>
            </div>
          </form>
        )}

        {flow === "profile" && profileStep === 2 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitProfileStep();
            }}
            className="conv-stage"
          >
            <div className="conv-choices" role="group" aria-label="Quick town selection">
              {KWARA_TOWNS.map((town) => (
                <button
                  key={town}
                  type="button"
                  className="conv-chip"
                  aria-pressed={draft.city === town}
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      city: town === "Remote in Nigeria" ? "Ilorin" : town,
                      confirmed: false,
                    }))
                  }
                >
                  <span>{town}</span>
                </button>
              ))}
            </div>
            <div className="conv-field-row">
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-city`}>
                  Town or city
                </label>
                <input
                  id={`${uid}-city`}
                  name="city"
                  type="text"
                  autoComplete="address-level2"
                  required
                  className="conv-input"
                  value={draft.city}
                  onChange={(e) => {
                    setError("");
                    setDraft((d) => ({ ...d, city: e.target.value, confirmed: false }));
                  }}
                  placeholder="Ilorin"
                />
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-email`}>
                  Email address
                </label>
                <input
                  id={`${uid}-email`}
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="conv-input"
                  value={draft.email}
                  onChange={(e) => {
                    setError("");
                    setDraft((d) => ({ ...d, email: e.target.value, confirmed: false }));
                  }}
                  placeholder="you@example.com"
                />
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-phone`}>
                  Phone or WhatsApp number
                </label>
                <input
                  id={`${uid}-phone`}
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  className="conv-input"
                  value={draft.phone}
                  onChange={(e) => {
                    setError("");
                    setDraft((d) => ({ ...d, phone: e.target.value, confirmed: false }));
                  }}
                  placeholder="0803 000 0000"
                />
              </div>
            </div>
            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setProfileStep(1)}
              >
                <span>Back</span>
              </button>
              <button type="submit" className="conv-btn conv-btn-primary">
                <span>Save location and contact</span>
              </button>
            </div>
          </form>
        )}

        {flow === "profile" && profileStep === 3 && (
          <div className="conv-stage">
            <p className="conv-question">What can you do?</p>
            <p className="conv-step-help">Choose only what you have actually done or used. You can add your own below.</p>
            {SKILL_GROUPS.map((group) => (
              <div className="conv-choice-group" key={group.label}>
                <h3>{group.label}</h3>
                <div className="conv-choices" role="group" aria-label={group.label}>
                  {group.items.map((skill) => {
                    const active = draft.skills.some((s) => canonical(s) === canonical(skill));
                    return <button key={skill} type="button" className="conv-chip" aria-pressed={active} onClick={() => {
                      setError("");
                      setDraft((d) => ({ ...d, confirmed: false, skills: active ? d.skills.filter((s) => canonical(s) !== canonical(skill)) : [...d.skills, skill] }));
                    }}>{active && <Check size={14} aria-hidden="true" />}<span>{skill}</span></button>;
                  })}
                </div>
              </div>
            ))}
            <div className="conv-inline-bar">
              <label className="visually-hidden" htmlFor={`${uid}-custom-skill`}>
                Add another skill
              </label>
              <input
                id={`${uid}-custom-skill`}
                name="custom_skill"
                type="text"
                className="conv-input"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    const v = customSkill.trim();
                    if (v && !draft.skills.some((s) => canonical(s) === canonical(v))) {
                      setDraft((d) => ({ ...d, skills: [...d.skills, v], confirmed: false }));
                    }
                    setCustomSkill("");
                  }
                }}
                placeholder="Add another skill (e.g. Tailoring, AutoCAD, POS reconciliation)"
              />
              <button
                type="button"
                className="conv-btn conv-btn-secondary"
                onClick={() => {
                  const v = customSkill.trim();
                  if (v && !draft.skills.some((s) => canonical(s) === canonical(v))) {
                    setDraft((d) => ({ ...d, skills: [...d.skills, v], confirmed: false }));
                  }
                  setCustomSkill("");
                }}
              >
                <span>Add skill</span>
              </button>
            </div>
            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setProfileStep(2)}
              >
                <span>Back</span>
              </button>
              <button
                type="button"
                className="conv-btn conv-btn-primary"
                onClick={() => void submitProfileStep()}
              >
                <span>Continue with {draft.skills.length} selected</span>
              </button>
            </div>
          </div>
        )}

        {flow === "profile" && profileStep === 4 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitProfileStep();
            }}
            className="conv-stage"
          >
            <div className="conv-field-row">
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-exp-title`}>
                  Role or responsibility
                </label>
                <input
                  id={`${uid}-exp-title`}
                  name="exp_title"
                  type="text"
                  className="conv-input"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="e.g. Shop assistant, SIWES intern, Social page admin"
                />
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-exp-org`}>
                  Workplace, business, or campus body
                </label>
                <input
                  id={`${uid}-exp-org`}
                  name="exp_org"
                  type="text"
                  className="conv-input"
                  value={expOrg}
                  onChange={(e) => setExpOrg(e.target.value)}
                  placeholder="e.g. Family store, Challenge Ilorin"
                />
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-exp-dates`}>
                  Dates
                </label>
                <input
                  id={`${uid}-exp-dates`}
                  name="exp_dates"
                  type="text"
                  className="conv-input"
                  value={expDates}
                  onChange={(e) => setExpDates(e.target.value)}
                  placeholder="e.g. 2024 to 2025"
                />
              </div>
            </div>
            <div className="conv-field">
              <label className="conv-label" htmlFor={`${uid}-exp-lines`}>
                What did you actually do? (one activity per line, no guessed numbers)
              </label>
              <textarea
                id={`${uid}-exp-lines`}
                name="exp_bullets"
                className="conv-textarea"
                value={expLines}
                onChange={(e) => setExpLines(e.target.value)}
                placeholder={
                  "Recorded daily stock in Microsoft Excel.\nAnswered customer inquiries in person and on WhatsApp."
                }
              />
            </div>
            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setProfileStep(3)}
              >
                <span>Back</span>
              </button>
              <button type="submit" className="conv-btn conv-btn-primary">
                <span>Save experience</span>
              </button>
            </div>
          </form>
        )}

        {flow === "profile" && profileStep === 5 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitProfileStep();
            }}
            className="conv-stage"
          >
            <div className="conv-field">
              <label className="conv-label" htmlFor={`${uid}-education`}>
                Education, trade training, or certificate
              </label>
              <input
                id={`${uid}-education`}
                name="education"
                type="text"
                className="conv-input"
                value={draft.education}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, education: e.target.value, confirmed: false }))
                }
                placeholder="e.g. HND Business Administration, Kwara State Polytechnic, 2025"
              />
            </div>
            <fieldset className="conv-fieldset">
              <legend className="conv-legend">NYSC status</legend>
              <div className="conv-choices">
                {(
                  [
                    ["completed", "Completed"],
                    ["serving", "Currently serving"],
                    ["exempt", "Exempt"],
                    ["not_started", "Not started"],
                    ["not_applicable", "Not applicable"],
                  ] as const
                ).map(([val, label]) => (
                  <label key={val} className="conv-check">
                    <input
                      type="radio"
                      name="nysc_status"
                      value={val}
                      checked={draft.nysc === val}
                      onChange={() =>
                        setDraft((d) => ({ ...d, nysc: val, confirmed: false }))
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setProfileStep(4)}
              >
                <span>Back</span>
              </button>
              <button type="submit" className="conv-btn conv-btn-primary">
                <span>Continue</span>
              </button>
            </div>
          </form>
        )}

        {flow === "profile" && profileStep === 6 && (
          <div className="conv-stage">
            <div className="conv-well">
              <div className="conv-well-row">
                <strong>{draft.name || "Candidate draft"}</strong>
                <span>{draft.city || "Kwara"}</span>
              </div>
              <p className="conv-hint">
                Skills ({draft.skills.length}): {draft.skills.join(", ") || "None yet"}
              </p>
            </div>

            <div className="conv-field">
              <label className="conv-label" htmlFor={`${uid}-target-roles`}>
                Target roles (comma-separated)
              </label>
              <input
                id={`${uid}-target-roles`}
                name="target_roles"
                type="text"
                className="conv-input"
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                placeholder="e.g. Customer support associate, Administrative assistant"
              />
            </div>

            <label className="conv-check">
              <input
                type="checkbox"
                name="confirm_truth"
                checked={truthChecked}
                onChange={(e) => setTruthChecked(e.target.checked)}
              />
              <span>
                I confirm these facts reflect real skills and activities I have actually performed.
              </span>
            </label>

            <div className="conv-actions">
              <div className="conv-actions-start">
                <button
                  type="button"
                  className="conv-btn conv-btn-ghost"
                  onClick={() => setProfileStep(1)}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>Edit answers</span>
                </button>
              </div>
              <div className="conv-actions-end">
                <button
                  type="button"
                  className="conv-btn conv-btn-primary"
                  disabled={busy}
                  onClick={() => void submitProfileStep()}
                >
                  {busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
                  <span>Save confirmed profile</span>
                </button>
                {draft.confirmed && adapter.mode === "home" && adapter.onOpenWorkspace && (
                  <button
                    type="button"
                    className="conv-btn conv-btn-secondary"
                    onClick={() => adapter.onOpenWorkspace?.("tailor", ranked[0]?.job.id || null)}
                  >
                    <BriefcaseBusiness size={16} aria-hidden="true" />
                    <span>Open my matches in workspace</span>
                  </button>
                )}
                {draft.confirmed && adapter.mode === "workspace" && (
                  <button
                    type="button"
                    className="conv-btn conv-btn-secondary"
                    onClick={() => switchFlow("tailor")}
                  >
                    <span>Tailor CV to top match</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* FLOW 2: VACANCY IMPORT                                          */}
        {/* =============================================================== */}
        {flow === "import" && importStep === 0 && (
          <div className="conv-stage">
            <p className="conv-question">Share the vacancy post, link, or flyer</p>
            <input
              ref={mediaFileRef}
              id={`${uid}-media-upload`}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
              tabIndex={-1}
              aria-hidden="true"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportSource(f);
                e.currentTarget.value = "";
              }}
            />
            <div className="conv-choices">
              <button
                type="button"
                className="conv-chip"
                aria-pressed={importMode === "text"}
                onClick={() => setImportMode("text")}
              >
                <span>Paste WhatsApp or social text</span>
              </button>
              <button
                type="button"
                className="conv-chip"
                aria-pressed={importMode === "url"}
                onClick={() => setImportMode("url")}
              >
                <span>Public HTTPS link</span>
              </button>
              <button
                type="button"
                className="conv-chip"
                onClick={() => mediaFileRef.current?.click()}
              >
                <Upload size={15} aria-hidden="true" />
                <span>Upload flyer or video</span>
              </button>
              <button
                type="button"
                className="conv-chip"
                onClick={() => {
                  setImportMode("text");
                  setImportText(SAMPLE_WHATSAPP_POST);
                  void handleImportSource(undefined, SAMPLE_WHATSAPP_POST);
                }}
              >
                <span>Try sample WhatsApp post</span>
              </button>
            </div>

            {importMode === "text" ? (
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-vacancy-text`}>
                  Vacancy announcement text
                </label>
                <textarea
                  id={`${uid}-vacancy-text`}
                  name="vacancy_text"
                  className="conv-textarea"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Paste the job post text including how to apply..."
                />
              </div>
            ) : (
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-vacancy-url`}>
                  Public listing URL (https://)
                </label>
                <input
                  id={`${uid}-vacancy-url`}
                  name="vacancy_url"
                  type="url"
                  autoComplete="url"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="conv-input"
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://example.com/jobs/ilorin-admin"
                />
              </div>
            )}

            <div className="conv-actions">
              <span className="conv-hint">
                Unverified leads never auto-publish without your check.
              </span>
              <button
                type="button"
                className="conv-btn conv-btn-primary"
                disabled={busy}
                onClick={() => void handleImportSource()}
              >
                {busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
                <span>Extract vacancy details</span>
              </button>
            </div>
          </div>
        )}

        {flow === "import" && importStep === 1 && activeLead && (
          <div className="conv-stage">
            <p className="conv-question">Do the role title, employer, and location match the post?</p>
            <div className="conv-field-row">
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-lead-title`}>
                  Role title
                </label>
                <input
                  id={`${uid}-lead-title`}
                  type="text"
                  className="conv-input"
                  value={activeLead.title}
                  onChange={(e) => setActiveLead({ ...activeLead, title: e.target.value })}
                />
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-lead-company`}>
                  Employer
                </label>
                <input
                  id={`${uid}-lead-company`}
                  type="text"
                  className="conv-input"
                  value={activeLead.company}
                  onChange={(e) => setActiveLead({ ...activeLead, company: e.target.value })}
                />
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-lead-loc`}>
                  Location
                </label>
                <input
                  id={`${uid}-lead-loc`}
                  type="text"
                  className="conv-input"
                  value={activeLead.location}
                  onChange={(e) => setActiveLead({ ...activeLead, location: e.target.value })}
                />
              </div>
            </div>
            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setImportStep(0)}
              >
                <span>Start another import</span>
              </button>
              <button
                type="button"
                className="conv-btn conv-btn-primary"
                onClick={() => void advanceImportReview()}
              >
                <span>Confirm identity</span>
              </button>
            </div>
          </div>
        )}

        {flow === "import" && importStep === 2 && activeLead && (
          <div className="conv-stage">
            <p className="conv-question">Check detected skills and closing date</p>
            <div className="conv-choices">
              {activeLead.requiredSkills.map((sk) => (
                <button
                  key={sk}
                  type="button"
                  className="conv-chip"
                  aria-pressed={true}
                  onClick={() =>
                    setActiveLead({
                      ...activeLead,
                      requiredSkills: activeLead.requiredSkills.filter((s) => s !== sk),
                    })
                  }
                >
                  <Check size={14} aria-hidden="true" />
                  <span>{sk}</span>
                </button>
              ))}
            </div>
            <div className="conv-field-row">
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-lead-skill`}>
                  Add a required skill from the post
                </label>
                <div className="conv-inline-bar">
                  <input
                    id={`${uid}-lead-skill`}
                    type="text"
                    className="conv-input"
                    value={leadSkillInput}
                    onChange={(e) => setLeadSkillInput(e.target.value)}
                    placeholder="e.g. Bookkeeping"
                  />
                  <button
                    type="button"
                    className="conv-btn conv-btn-secondary"
                    onClick={() => {
                      const v = leadSkillInput.trim();
                      if (v && !activeLead.requiredSkills.includes(v)) {
                        setActiveLead({
                          ...activeLead,
                          requiredSkills: [...activeLead.requiredSkills, v],
                        });
                      }
                      setLeadSkillInput("");
                    }}
                  >
                    <span>Add</span>
                  </button>
                </div>
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-lead-deadline`}>
                  Closing date (YYYY-MM-DD or blank)
                </label>
                <input
                  id={`${uid}-lead-deadline`}
                  type="text"
                  className="conv-input"
                  value={activeLead.deadline || ""}
                  onChange={(e) =>
                    setActiveLead({ ...activeLead, deadline: e.target.value.trim() || null })
                  }
                  placeholder="2027-03-31"
                />
              </div>
            </div>
            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setImportStep(1)}
              >
                <span>Back</span>
              </button>
              <button
                type="button"
                className="conv-btn conv-btn-primary"
                onClick={() => void advanceImportReview()}
              >
                <span>Confirm requirements</span>
              </button>
            </div>
          </div>
        )}

        {flow === "import" && importStep === 3 && activeLead && (
          <div className="conv-stage">
            <p className="conv-question">Confirm application method and destination</p>
            <div className="conv-field-row">
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-app-type`}>
                  How candidates apply
                </label>
                <select
                  id={`${uid}-app-type`}
                  className="conv-select"
                  value={activeLead.applicationType}
                  onChange={(e) =>
                    setActiveLead({
                      ...activeLead,
                      applicationType: e.target.value as Lead["applicationType"],
                    })
                  }
                >
                  <option value="email">Email</option>
                  <option value="external_form">External form (HTTPS)</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="walk_in">Walk-in</option>
                  <option value="direct_message">Direct message</option>
                  <option value="unknown">Not stated</option>
                </select>
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-app-dest`}>
                  Destination email, link, or address
                </label>
                <input
                  id={`${uid}-app-dest`}
                  type="text"
                  className="conv-input"
                  value={activeLead.applicationDestination || ""}
                  onChange={(e) =>
                    setActiveLead({
                      ...activeLead,
                      applicationDestination: e.target.value.trim() || null,
                    })
                  }
                  placeholder="careers@example.com"
                />
              </div>
            </div>
            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => {
                  setImportStep(0);
                  setPublishedJob(null);
                }}
              >
                <span>Import another</span>
              </button>
              <div className="conv-actions-end">
                <button
                  type="button"
                  className="conv-btn conv-btn-primary"
                  disabled={busy}
                  onClick={() => void advanceImportReview()}
                >
                  {busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
                  <span>Save to my opportunities</span>
                </button>
                {publishedJob && (
                  <button
                    type="button"
                    className="conv-btn conv-btn-secondary"
                    onClick={() => switchFlow("tailor")}
                  >
                    <span>Tailor CV for this role</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* FLOW 3: TAILOR CV                                               */}
        {/* =============================================================== */}
        {flow === "tailor" && tailorStep === 0 && (
          <div className="conv-stage">
            <p className="conv-question">Which opportunity are we tailoring your CV for?</p>
            <div className="conv-field">
              <label className="conv-label" htmlFor={`${uid}-tailor-job`}>
                Target opportunity
              </label>
              <select
                id={`${uid}-tailor-job`}
                className="conv-select"
                value={selectedJobId}
                onChange={(e) => {
                  setSelectedJobId(e.target.value);
                  const found = availableJobs.find((j) => j.id === e.target.value) || null;
                  adapter.onSelectTargetJob?.(found);
                }}
              >
                {ranked.map((m) => (
                  <option key={m.job.id} value={m.job.id}>
                    {m.job.title} ({m.job.company}){m.job.isDemo ? " [sample]" : ""} : {m.score}/100 fit
                  </option>
                ))}
              </select>
            </div>
            {activeJob && activeMatch && (
              <div className="conv-well">
                <div className="conv-well-row">
                  <strong>
                    {activeJob.title} at {activeJob.company}
                  </strong>
                  <span className="num">{activeMatch.score}/100 fit</span>
                </div>
                <p className="conv-hint">{activeMatch.eligibilityReason}</p>
              </div>
            )}
            <div className="conv-actions">
              <span className="conv-hint">Existing skills and bullets reorder by relevance.</span>
              <button
                type="button"
                className="conv-btn conv-btn-primary"
                onClick={() => {
                  if (!activeJob || !activeMatch) return;
                  setTailorTurns((t) => [
                    ...t,
                    makeTurn("you", `Tailor for ${activeJob.title}`),
                    makeTurn(
                      "desk",
                      activeMatch.missing.length
                        ? `You match ${activeMatch.matched.length} required skills. Before we export, have you genuinely used any of the ${activeMatch.missing.length} missing skills?`
                        : "You already cover every listed required skill. Let us review the tailored order.",
                    ),
                  ]);
                  setTailorStep(activeMatch.missing.length ? 1 : 2);
                }}
              >
                <span>Check skill evidence</span>
              </button>
            </div>
          </div>
        )}

        {flow === "tailor" && tailorStep === 1 && activeMatch && (
          <div className="conv-stage">
            <p className="conv-question">
              Have you genuinely used any of these skills not yet on your profile?
            </p>
            <div className="conv-choices">
              {activeMatch.missing.map((sk) => (
                <button
                  key={sk}
                  type="button"
                  className="conv-chip"
                  aria-pressed={claimedGapSkill === sk}
                  onClick={() => setClaimedGapSkill(claimedGapSkill === sk ? "" : sk)}
                >
                  <span>{sk}</span>
                </button>
              ))}
            </div>
            {claimedGapSkill && (
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-gap-proof`}>
                  Write one real activity where you used {claimedGapSkill}
                </label>
                <div className="conv-inline-bar">
                  <input
                    id={`${uid}-gap-proof`}
                    type="text"
                    className="conv-input"
                    value={claimedGapProof}
                    onChange={(e) => setClaimedGapProof(e.target.value)}
                    placeholder={`e.g. Used ${claimedGapSkill} during my internship to...`}
                  />
                  <button
                    type="button"
                    className="conv-btn conv-btn-secondary"
                    disabled={busy}
                    onClick={() => void handleAddGapProof()}
                  >
                    <span>Add real proof</span>
                  </button>
                </div>
              </div>
            )}
            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setTailorStep(0)}
              >
                <span>Change role</span>
              </button>
              <div className="conv-actions-end">
                <button
                  type="button"
                  className="conv-btn conv-btn-ghost"
                  onClick={() => {
                    setLearnSkill(activeMatch.missing[0] || "");
                    switchFlow("learn");
                  }}
                >
                  <span>Learn missing skills instead</span>
                </button>
                <button
                  type="button"
                  className="conv-btn conv-btn-primary"
                  onClick={() => setTailorStep(2)}
                >
                  <span>Keep CV strictly as proven</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {flow === "tailor" && tailorStep >= 2 && activeJob && (
          <div className="conv-stage">
            <div className="conv-well">
              <div className="conv-well-row">
                <strong>{tailoredPreview.name || "Confirm your profile first"}</strong>
                <span>Tailored for {activeJob.title}</span>
              </div>
              <p className="conv-hint">
                Lead skills: {tailoredPreview.skills.slice(0, 6).join(", ") || "None confirmed yet"}
              </p>
              {tailoredPreview.experience[0]?.bullets[0] && (
                <p className="conv-hint">
                  Lead bullet: {tailoredPreview.experience[0].bullets[0]}
                </p>
              )}
            </div>

            <label className="conv-check">
              <input
                type="checkbox"
                checked={tailorReviewed}
                onChange={(e) => setTailorReviewed(e.target.checked)}
              />
              <span>I have checked this tailored summary and confirm every claim is accurate.</span>
            </label>

            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setTailorStep(0)}
              >
                <span>Pick another role</span>
              </button>
              <div className="conv-actions-end">
                {adapter.onDownloadCv ? (
                  <button
                    type="button"
                    className="conv-btn conv-btn-primary"
                    disabled={!tailorReviewed || busy || !currentProfile.confirmed}
                    onClick={async () => {
                      setBusy(true);
                      setError("");
                      try {
                        await adapter.onDownloadCv?.(activeJob.id);
                        setStatusMsg("Downloaded A4 PDF and archived snapshot.");
                      } catch (e) {
                        setError((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Download size={16} aria-hidden="true" />
                    <span>Download tailored PDF</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="conv-btn conv-btn-primary"
                    onClick={() => adapter.onOpenWorkspace?.("tailor", activeJob.id)}
                  >
                    <span>Open PDF studio</span>
                  </button>
                )}
                <button
                  type="button"
                  className="conv-btn conv-btn-secondary"
                  onClick={() => {
                    startApplyForJob(activeJob);
                    switchFlow("apply");
                  }}
                >
                  <span>Prepare application note</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* FLOW 4: PREPARE APPLICATION                                     */}
        {/* =============================================================== */}
        {flow === "apply" && applyStep === 0 && (
          <div className="conv-stage">
            <p className="conv-question">Which vacancy are you preparing to apply for?</p>
            <div className="conv-field">
              <label className="conv-label" htmlFor={`${uid}-apply-job`}>
                Vacancy
              </label>
              <select
                id={`${uid}-apply-job`}
                className="conv-select"
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
              >
                {ranked.map((m) => (
                  <option key={m.job.id} value={m.job.id}>
                    {m.job.title} at {m.job.company}
                    {m.job.isDemo ? " [sample]" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="conv-actions">
              <span className="conv-hint">You control every submission; TalentKwara never auto-sends.</span>
              <button
                type="button"
                className="conv-btn conv-btn-primary"
                onClick={() => activeJob && startApplyForJob(activeJob)}
              >
                <span>Draft application message</span>
              </button>
            </div>
          </div>
        )}

        {flow === "apply" && applyStep === 1 && activeJob && (
          <div className="conv-stage">
            <div className="conv-field">
              <label className="conv-label" htmlFor={`${uid}-personal-line`}>
                Optional: add one honest line about why {activeJob.company} fits you
              </label>
              <div className="conv-inline-bar">
                <input
                  id={`${uid}-personal-line`}
                  type="text"
                  className="conv-input"
                  value={personalLine}
                  onChange={(e) => setPersonalLine(e.target.value)}
                  placeholder="e.g. I live 15 minutes from Taiwo Road and can start immediately."
                />
                <button
                  type="button"
                  className="conv-btn conv-btn-secondary"
                  onClick={() => {
                    if (!personalLine.trim()) return;
                    setMessageText((m) => `${m}\n\nNote: ${personalLine.trim()}`);
                    setPersonalLine("");
                  }}
                >
                  <span>Insert line</span>
                </button>
              </div>
            </div>

            <div className="conv-field">
              <label className="conv-label" htmlFor={`${uid}-msg-body`}>
                Application message
              </label>
              <textarea
                id={`${uid}-msg-body`}
                className="conv-textarea"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
              />
              <span className="conv-hint">
                {activeJob.subjectLine
                  ? `Required subject: ${activeJob.subjectLine}`
                  : `Suggested subject: Application for ${activeJob.title}`}
              </span>
            </div>

            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(messageText);
                    setStatusMsg("Copied application message to clipboard.");
                  } catch {
                    setError("Select and copy the message text manually.");
                  }
                }}
              >
                <Clipboard size={15} aria-hidden="true" />
                <span>Copy message</span>
              </button>
              <button
                type="button"
                className="conv-btn conv-btn-primary"
                onClick={() => setApplyStep(2)}
              >
                <span>Check required documents</span>
              </button>
            </div>
          </div>
        )}

        {flow === "apply" && applyStep >= 2 && activeJob && (
          <div className="conv-stage">
            <fieldset className="conv-fieldset">
              <legend className="conv-legend">Pre-send checklist for {activeJob.company}</legend>
              {(activeJob.requiredDocuments.length
                ? activeJob.requiredDocuments
                : ["Tailored PDF CV"]
              ).map((doc) => (
                <label key={doc} className="conv-check">
                  <input
                    type="checkbox"
                    checked={checkedDocs.includes(doc)}
                    onChange={(e) =>
                      setCheckedDocs((prev) =>
                        e.target.checked ? [...prev, doc] : prev.filter((x) => x !== doc),
                      )
                    }
                  />
                  <span>Attached: {doc}</span>
                </label>
              ))}
              <label className="conv-check">
                <input
                  type="checkbox"
                  checked={checkedDocs.includes("__safety")}
                  onChange={(e) =>
                    setCheckedDocs((prev) =>
                      e.target.checked
                        ? [...prev, "__safety"]
                        : prev.filter((x) => x !== "__safety"),
                    )
                  }
                />
                <span>Confirmed the employer is not asking for payment or banking PINs</span>
              </label>
            </fieldset>

            <div className="conv-field-row">
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-apply-stage`}>
                  Tracking stage
                </label>
                <select
                  id={`${uid}-apply-stage`}
                  className="conv-select"
                  value={applyStage}
                  onChange={(e) => setApplyStage(e.target.value as Application["status"])}
                >
                  <option value="saved">Saved</option>
                  <option value="preparing">Preparing</option>
                  <option value="applied">Applied</option>
                  <option value="interview">Interview</option>
                </select>
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-apply-notes`}>
                  Personal reminder or deadline note
                </label>
                <input
                  id={`${uid}-apply-notes`}
                  type="text"
                  className="conv-input"
                  value={applyNotes}
                  onChange={(e) => setApplyNotes(e.target.value)}
                  placeholder="e.g. Follow up next Tuesday if no reply"
                />
              </div>
            </div>

            <div className="conv-actions">
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setApplyStep(1)}
              >
                <span>Back to message</span>
              </button>
              <button
                type="button"
                className="conv-btn conv-btn-primary"
                disabled={busy}
                onClick={() => void savePreparedApplication()}
              >
                {busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
                <span>Save tracked application</span>
              </button>
            </div>
          </div>
        )}

        {/* =============================================================== */}
        {/* FLOW 5: SKILL LEARNING / GAP COACHING                           */}
        {/* =============================================================== */}
        {flow === "learn" && learnStep === 0 && (
          <div className="conv-stage">
            <p className="conv-question">Which role and skill gap do you want to work on?</p>
            <div className="conv-field-row">
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-learn-job`}>
                  Target role
                </label>
                <select
                  id={`${uid}-learn-job`}
                  className="conv-select"
                  value={selectedJobId}
                  onChange={(e) => {
                    setSelectedJobId(e.target.value);
                    setLearnSkill("");
                  }}
                >
                  {availableJobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({j.company}){j.isDemo ? " [sample]" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="conv-field">
                <label className="conv-label" htmlFor={`${uid}-learn-pace`}>
                  Weekly practice time
                </label>
                <select
                  id={`${uid}-learn-pace`}
                  className="conv-select"
                  value={learnPace}
                  onChange={(e) => setLearnPace(e.target.value)}
                >
                  <option value="30 minutes a day">30 minutes a day</option>
                  <option value="1 hour in the evenings">1 hour in the evenings</option>
                  <option value="Weekend practice block">Weekend practice block</option>
                </select>
              </div>
            </div>

            <div className="conv-choices" role="group" aria-label="Skills for this opportunity">
              {jobSkillsForLearning.map((sk) => {
                const chosen = (learnSkill || jobSkillsForLearning[0]) === sk;
                return (
                  <button
                    key={sk}
                    type="button"
                    className="conv-chip"
                    aria-pressed={chosen}
                    onClick={() => setLearnSkill(sk)}
                  >
                    <span>{sk}</span>
                  </button>
                );
              })}
            </div>

            <div className="conv-actions">
              <span className="conv-hint">
                Courses build ability; only completed work goes on your CV.
              </span>
              <button
                type="button"
                className="conv-btn conv-btn-primary"
                disabled={busy || !jobSkillsForLearning.length}
                onClick={() => void fetchSkillPlan(learnSkill || jobSkillsForLearning[0])}
              >
                {busy && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
                <span>Build my learning plan</span>
              </button>
            </div>
          </div>
        )}

        {flow === "learn" && learnStep >= 1 && learningData && (
          <div className="conv-stage">
            <div className="conv-well">
              <div className="conv-well-row">
                <strong>One-week proof task for {learningData.skill}</strong>
                <span>{learnPace}</span>
              </div>
              <p className="conv-hint">
                {PRACTICAL_PROJECTS[canonical(learningData.skill)] ||
                  `Complete one small, real artifact using ${learningData.skill} for a local shop, club, or personal sample so you have concrete work to show.`}
              </p>
            </div>

            {learningData.resources.length > 0 && (
              <ul className="conv-resource-list" role="list">
                {learningData.resources.map((r) => (
                  <li key={r.id} className="conv-resource-item">
                    <div>
                      <strong>{r.title}</strong>
                      <p className="conv-hint">{r.reason}</p>
                    </div>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="conv-btn conv-btn-secondary"
                    >
                      <span>Open on {r.platform}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}

            <div className="conv-choices">
              {learningData.shortcuts.map((s) => (
                <a
                  key={s.platform}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="conv-btn conv-btn-secondary"
                >
                  <span>Search {s.platform} tutorials</span>
                </a>
              ))}
              <button
                type="button"
                className="conv-btn conv-btn-ghost"
                onClick={() => setLearnStep(0)}
              >
                <span>Pick another skill</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
