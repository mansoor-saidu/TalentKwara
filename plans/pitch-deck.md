# TalentKwara pitch deck draft

## 1. The problem

Kwara jobseekers often have relevant informal experience but struggle to describe it clearly, assess job posts, and track applications. A vacancy screenshot can hide important requirements or unclear application destinations.

## 2. The product

TalentKwara turns a CV or notes into a reviewable profile, extracts vacancies from text and permitted media, shows evidence-based fit, and produces truthful CV and application drafts. The candidate confirms every claim.

## 3. How the workflow runs

Upload or write a profile → review Gemini extraction → import and review a vacancy → inspect match evidence → prepare a CV and interview questions → track the application. Career agents expose their observable steps and do not send applications or alter facts automatically.

## 4. Local relevance

Kwara phrase helpers recognize a limited set of explicit shop, market and stock activities. Job category labels and location checks support local opportunities without assuming every remote vacancy accepts applicants in Nigeria.

## 5. Evidence of operation

The build and typecheck pass. Unit tests and isolated API smoke checks cover extraction, matching, exports, agent history, Kwara helpers and workspace separation. A live Gemini request parsed a CV PDF and processed a video upload; a live interview agent returned grounded practice questions. Time saved on the dashboard is a transparent estimate, not a measured outcome.

## 6. Feasibility and next steps

The pilot uses Next.js, private Supabase storage for signed-in uploads, and SQLite for local workspace and agent history. Offline edits queue while the app is open; AI and new page loads need connectivity. Next: field-test with consenting jobseekers, collect actual outcome data, connect the agreed OTP/email Edge Function delivery flow, and validate production hosting and durable storage.

**Demo note:** Use only fictional sample candidate and vacancy data. Do not claim live placements, measured hours saved, or employer verification.
