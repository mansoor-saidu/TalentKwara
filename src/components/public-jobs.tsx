"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, Plus, MapPin } from "lucide-react";
import type { Job } from "@/lib/schemas";
import { JOB_PROVIDERS, type JobFeedStatus } from "@/lib/job-sources";
import "./public-jobs.css";

export function PublicJobs({ jobs, sources = [] }: { jobs: Job[]; sources?: JobFeedStatus[] }) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("all");
  const listings = useMemo(() => jobs.filter(job => job.status !== "closed" && (!job.eligibleCountries.length || job.eligibleCountries.some(country => /^(nigeria|worldwide|global|any)$/i.test(country.trim()))) && (!job.deadline || new Date(`${job.deadline}T23:59:59Z`).getTime() >= Date.now()) && (mode === "all" || job.workMode === mode) && `${job.title} ${job.company} ${job.location} ${job.requiredSkills.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase())), [jobs, query, mode]);
  return <section className="public-jobs" aria-labelledby="jobs-title"><div className="container">
    <div className="jobs-page-heading"><div><h1 id="jobs-title">Find your next opportunity.</h1><p>Find a role worth your time. Check the requirements, tailor your CV, then apply at the source.</p></div><Link href="/post-job" className="jobs-share"><Plus size={17} aria-hidden="true" />Share a job</Link></div>


    <div className="jobs-search-bar"><label className="jobs-search"><span>Role, company or skill</span><div><Search size={19} aria-hidden="true" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search jobs" /></div></label><label className="jobs-mode"><span>Work arrangement</span><select value={mode} onChange={event => setMode(event.target.value)}><option value="all">All arrangements</option><option value="onsite">On site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option></select></label></div>
    <p className="jobs-result-count" role="status">{listings.length} {listings.length === 1 ? "opportunity" : "opportunities"}{query.trim() ? ` for “${query.trim()}”` : " to explore"}</p>
    {sources.length > 0 && <div className="job-feed-sources" aria-label="Job data sources">{sources.map(source => { const provider = JOB_PROVIDERS[source.provider]; return <div key={source.provider}><a href={provider.url} target="_blank" rel="noopener noreferrer"><img src={provider.logo} alt="" width={24} height={24} />{provider.name}</a><span>{source.state === "unavailable" ? "Temporarily unavailable" : `${source.count} roles${source.state === "partial" ? ", some feeds unavailable" : ""}`}</span></div>; })}<p>Imported via public APIs. Remotive listings are delayed by 24 hours.</p></div>}
    <div className="public-job-list">{listings.map(job => <details className="public-job-row" key={job.id}><summary><div><span className="job-public-status">{job.isDemo ? "Sample listing" : job.provider ? "Imported listing" : job.reviewStatus === "source_checked" ? "Source checked" : "Needs source review"}</span>{job.provider && <span className="job-provider-inline"><img src={JOB_PROVIDERS[job.provider].logo} alt="" width={20} height={20} />{JOB_PROVIDERS[job.provider].name}</span>}<h2>{job.title}</h2><p>{job.company}</p><span className="job-public-location"><MapPin size={14} aria-hidden="true" />{job.location}{job.workMode !== "unknown" ? ` (${job.workMode === "onsite" ? "on site" : job.workMode})` : ""}</span></div><span className="job-expand-label">View role<Plus size={18} aria-hidden="true" /></span></summary><div className="job-public-details">
      {job.isDemo && <p className="job-sample-note">This is an illustrative vacancy for exploring TalentKwara. Confirm a real opening before applying.</p>}
      <p>{job.description || "Read the original source for the full job description."}</p>
      {job.requiredSkills.length > 0 && <div><h3>Required skills</h3><ul className="job-public-skills">{job.requiredSkills.map(skill => <li key={skill}>{skill}</li>)}</ul></div>}
      {job.provider && <a className="job-data-source" href={job.sourceUrl || JOB_PROVIDERS[job.provider].url} target="_blank" rel="noopener noreferrer"><img src={JOB_PROVIDERS[job.provider].logo} alt="" width={24} height={24} />Imported via {JOB_PROVIDERS[job.provider].name}<ArrowUpRight size={16} aria-hidden="true" /></a>}
      {job.lastChecked && <p className="jobs-signin-note">Last checked: {new Date(job.lastChecked).toISOString().slice(0, 10)}. Confirm availability on the source.</p>}
      <p><strong>{job.provider ? "Published salary: " : "Salary: "}</strong>{job.salary || "Not disclosed"}</p>
      {job.deadline && <p><strong>Closing date: </strong>{job.deadline}</p>}
      <div className="job-public-actions"><Link href={`/upload-resume?job=${encodeURIComponent(job.id)}`}>Tailor CV for this role<ArrowUpRight size={16} aria-hidden="true" /></Link>{job.sourceUrl && /^https?:\/\//i.test(job.sourceUrl) && <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer">{job.provider === "remotive" ? "View and apply on Remotive" : "Read original source"}<ArrowUpRight size={16} aria-hidden="true" /></a>}{!job.provider && <Link href={`/app?flow=tailor&job=${encodeURIComponent(job.id)}`}>Check fit in workspace<ArrowUpRight size={16} aria-hidden="true" /></Link>}</div>{!job.provider && <p className="jobs-signin-note">Tailor a CV without signing in. Sign in only to save this role and track your application.</p>}
    </div></details>)}</div>
    {!listings.length && <div className="jobs-no-results"><h2>No matching roles right now.</h2><p>Try a different role, skill or work arrangement.</p><button type="button" onClick={() => { setQuery(""); setMode("all"); }}>Clear filters</button></div>}
    <div className="jobs-career-path"><strong>Found the right role?</strong><span>Bring its requirements into your CV. Keep every claim true.</span><Link href="/upload-resume">Tailor my CV <ArrowUpRight size={17} aria-hidden="true" /></Link></div>
    <aside className="jobs-salary-reference"><div><strong>Research salary expectations</strong><p>Explore Salary Index for salary research. Employer salary details are shown within each role when available.</p></div><a href="https://salaryindex.ng/" target="_blank" rel="noopener noreferrer">Visit Salary Index<ArrowUpRight size={16} aria-hidden="true" /></a></aside>
  </div></section>;
}
