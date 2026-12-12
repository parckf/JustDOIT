JUSTDOIT GYM APPLICATION
MASTER PROJECT PHASE REPORT
Project: JUSTDOIT
Architecture: HTML, CSS, JavaScript and Supabase
Frontend: Dependency-free, vanilla JavaScript
Backend: Supabase PostgreSQL, Auth, RLS and database functions
AI Integration: Anthropic Claude through Supabase Edge Functions (planned)
1. PROJECT OVERVIEW
JUSTDOIT is a personalized gym and workout management application.

The goal is to create a fitness platform that:
- Understands each user's fitness goals and experience.
- Creates personalized workout plans.
- Provides an exercise library with advanced filtering.
- Screens exercises against user-declared injuries and limitations.
- Manages workout routines and training schedules.
- Tracks workout completion and progress.
- Provides optional AI-powered fitness consultation.
The application should prioritize deterministic recommendations and minimize unnecessary AI API usage.
Design Philosophy
- Minimalist and professional.
- Warm cream background with muted sage-green accents.
- Clear navigation and information hierarchy.
- Responsive desktop, tablet and mobile layouts.
- Easy to understand for beginners.
- No unnecessary visual complexity.
2. COMPLETED PHASES
PHASE 1 — AUTHENTICATION AND FOUNDATION
Status: COMPLETE
Implemented
- Supabase email/password registration.
- User sign-in and sign-out.
- Session persistence.
- Access-token refresh.
- Authenticated application startup.
- User-specific planner storage in localStorage.
- Migration of old shared planner data to the first signed-in user's storage key, retaining the original as backup.
- Authentication interface.
Files created or modified
- auth.js
- config.example.js
- .gitignore
- index.html
- styles.css
- app.js
- README.md
Security
- Supabase publishable key is used in the frontend.
- Local config.js is excluded from Git.
- No service-role key or Anthropic key should be exposed in frontend code.
Verification
The user confirmed that registration and sign-in work.
PHASE 2 — EXERCISE LIBRARY INTEGRATION
Status: COMPLETE
Implemented
- Exercise data retrieved from Supabase.
- Authenticated exercise search.
- Text search.
- Muscle filtering.
- Equipment filtering.
- Difficulty filtering.
- Exercise location filtering.
- Combined filters.
- Pagination.
- Loading, empty and error states.
- Add Exercise integration.
- Swap Exercise integration.
- Exercise instructions and precautions.
Filtering correction
A genuine frontend issue was identified.

A browser change event was passed directly into the pagination parameter. Since the event object is truthy, the previous results could be appended while the count reflected the new filter.

Fixed:
- Filter changes reset pagination.
- Debounced search.
- In-flight request cancellation.
- Stale response protection.
- Result deduplication by exercise ID.
- Correct offset handling.
- Literal handling of special search characters.
- Secondary muscle matching.
- Grouped muscle filter mapping.
Live verification reported
- Dumbbells: 46 exercises.
- Bench: 34 exercises.
- Bench + Dumbbells: 67 exercises.
- Pagination produced 67 unique cards.
- Search "row" with Bench + Dumbbells: 3 results and 3 cards.
JavaScript syntax checks and git diff --check passed.
PHASE 3 — INJURY PROFILES AND SMART RECOMMENDATIONS
Status: COMPLETE
3.1 Injury profile management
Implemented:
- Dynamic injury-condition retrieval.
- User-specific injury profile retrieval.
- Add injury.
- Remove eligible injury entries.
- Save training experience.
- Save personal injury information.
- Clinician-blocked exercise information.
3.2 Injury-aware exercise screening
Existing database functions:
- search_exercises(p jsonb)
- exercise_safety(p_exercise_id bigint, p_cond_ids smallint[], p_blocked bigint[])
- suggest_alternatives(p_exercise_id bigint, p jsonb, p_limit int)
Implemented:
- Restricted exercise visibility with explanations.
- Caution classifications.
- Restriction reasons.
- Multiple-injury screening.
- Incomplete-screening identification.
- Alternative exercise suggestions.
- Independent screening of alternatives.
3.3 Medical safety
The application must not present an exercise as medically cleared or guaranteed safe.
- Unmatched restriction rules are identified as incomplete screening.
- Alternatives are suggestions, not medical clearance.
- Screening reasons are displayed.
- Missing or malformed injury profile data fails closed.
- A malformed response cannot silently appear as an empty injury profile.
3.4 Training-level recommendation correction
Problem identified:
Weighted Pull-Ups were being recommended to beginners.

Root cause:
- Backend supported experience filtering.
- Frontend did not initially provide a way to save profiles.experience.
- Generic starter templates included advanced movements without applying the backend experience filter.
Corrections:
- Added training-experience selection.
- Saved experience in profiles.experience.
- Searches and alternatives use saved experience.
- Beginner is the conservative default when no level is saved.
- Above-level exercises remain available through explicit difficulty browsing and are labeled as library browsing.
- Starter templates use more accessible movement regressions.
- Existing saved planner entries are preserved.
Catalog audit:
- 137 exercises.
- 91 beginner.
- 37 intermediate.
- 9 advanced.
3.5 Final review corrections
- Malformed profile responses now show errors.
- Invalid saved condition references stop screening.
- Alternative failures restore a Retry suggestions button.
- Medical wording was tightened.
- Authenticated bearer-token paths were reviewed against the checked-in SQL.
Manual testing
The user marked all ten injury-system testing items complete, including persistence, screening, multiple injuries and alternative screening.
Verification limitation
The connected Supabase tools were linked to a different project from the one configured in the application.

Consequently, the review relied on the checked-in SQL contract and the user's manual runtime testing. No migrations or database writes were performed during the review.
3. UI SIMPLIFICATION
Status: INITIAL REFINEMENT IMPLEMENTED; FURTHER REVIEW NEEDED
Changes visible in the latest screenshot
- More compact sidebar.
- Grouped secondary navigation.
- Collapsible Weekly Summary.
- Collapsible Weekly Volume.
- More prominent Today's Session.
- Preserved cream and sage-green visual identity.
- Cleaner dashboard spacing.
Remaining improvements
- Review horizontal clipping and responsive behavior.
- Improve top-header spacing.
- Simplify secondary navigation.
- Refine dashboard information hierarchy.
- Test desktop, tablet and mobile.
The goal is refinement, not a complete redesign.
4. PERSONALIZED ONBOARDING
Status: PLANNED — NOT YET VERIFIED AS IMPLEMENTED

The current application previously sent users directly to the dashboard after sign-in.

We want to introduce a first-time onboarding experience.
Proposed user journey
New user:
Sign up → Onboarding → Review profile → Personalized dashboard.

Returning user:
Sign in → Dashboard.

Incomplete onboarding:
Resume unfinished onboarding.
Proposed onboarding steps
Step 1 — Basic information
- Age or age range.
- Height (optional).
- Weight (optional).
Step 2 — Fitness goals
- Build muscle.
- Lose fat.
- Improve strength.
- Improve endurance.
- General fitness.
Step 3 — Training experience
- Beginner.
- Intermediate.
- Advanced.
Step 4 — Training preferences
- Available equipment.
- Training days per week.
- Preferred session duration.
- Preferred training split.
Step 5 — Injury and limitations
- Integrate the existing Injury Profile system.
- Allow users to declare relevant limitations.
- Skipping the step must not be treated as proof of having no injuries.
Step 6 — Review
- Display all answers.
- Allow edits.
- Save profile.
- Complete onboarding.
Technical requirements
- Inspect existing profiles schema first.
- Reuse existing fields where possible.
- Identify missing fields.
- Propose migrations before applying schema changes.
- Save profile information in Supabase.
- Follow RLS policies.
- Add a reliable onboarding-completion indicator.
- Support editing the profile later.
- Preserve existing user data.
Design requirements
- Existing cream and sage-green identity.
- Minimalist screens.
- One question or small group per screen.
- Progress indicator.
- Back and Continue controls.
- Responsive layout.
- No copied Solo Leveling interface.
5. PERSONAL TEST ACCOUNT RESET
Status: REQUESTED — NOT YET EXECUTED

The user wants to remove their existing test account and associated personal application data so they can register again and test onboarding as a new user.
Intended scope
- Existing Supabase Auth account.
- Associated user profile.
- Personal injury records.
- Saved workout routines.
- Other account-specific records.
- Associated local browser data.
Strict safety requirements
1. Identify the actual configured Supabase project.
2. Identify the authenticated user's account ID.
3. Prepare a list of records associated with that account.
4. Report exactly what will be deleted.
5. Obtain explicit user confirmation before deletion.
6. Use a secure administrative method for Auth account deletion.
7. Never expose the service-role key.
8. Never delete other users' data.
9. Never delete shared exercise or injury reference data.
10. Never drop tables or truncate the database.
The reset must not be performed until the deletion scope is reviewed and approved.
6. PHASE 4 — WORKOUT ROUTINE MANAGEMENT
Status: NOT STARTED

This phase should begin after onboarding and the account-reset requirements are resolved.
Objectives
- Save workout routines to Supabase.
- Load previously saved routines.
- Edit routines.
- Delete routines with confirmation.
- Separate routines by authenticated user.
- Preserve existing planner functionality.
- Preserve existing localStorage data.
- Handle loading, empty and error states.
Existing database functions to inspect
- upsert_routine
- get_routine
Reuse the existing database architecture where possible.

Do not rerun migrations or restructure the database unnecessarily.
7. FUTURE DEVELOPMENT ROADMAP
PHASE 5 — WORKOUT ROUTINE CHECKER
Status: PLANNED

Build a deterministic routine validation system.

Potential checks:
- Training volume.
- Exercise distribution.
- Muscle-group coverage.
- Weekly frequency.
- Recovery between sessions.
- Duplicate exercises.
- Experience-level compatibility.
- Injury-screening compatibility.
Use database functions and deterministic JavaScript logic where appropriate.

Do not use AI for routine calculations or safety screening.
PHASE 6 — AI FITNESS CONSULTATION
Status: PLANNED

Integrate Anthropic Claude through a Supabase Edge Function.

Requirements:
- User explicitly requests AI consultation.
- Anthropic API key stored only in Supabase Edge Function secrets.
- Authenticated requests.
- Input validation.
- Token and usage limits.
- Compact context.
- Cost monitoring.
- No direct API key exposure in frontend.
AI should assist with explanations and general fitness guidance, not replace deterministic screening.
PHASE 7 — PROGRESS TRACKING
Status: PLANNED

Potential features:
- Workout history.
- Exercise performance tracking.
- Personal records.
- Weekly consistency.
- Progress charts.
- Training milestones.
- Goal progress.
Keep calculations deterministic.
PHASE 8 — FINAL SECURITY, TESTING AND DEPLOYMENT
Status: PLANNED

Review:
- Authentication.
- RLS policies.
- User-data isolation.
- Edge Function security.
- API key handling.
- Database query performance.
- Responsive design.
- Browser compatibility.
- Error handling.
- Accessibility.
- Production deployment.
8. GLOBAL DEVELOPMENT RULES
These rules apply to every future phase.
Architecture
- Preserve vanilla HTML, CSS and JavaScript.
- Avoid unnecessary dependencies.
- Use native fetch where practical.
- Keep Supabase as the backend.
Data safety
- Never delete user data without explicit approval.
- Never rerun existing migrations without a specific reason.
- Never drop tables or truncate shared data.
- Preserve existing saved planner entries and routines.
Security
- Use authenticated bearer tokens.
- Respect RLS.
- Never expose service-role keys.
- Never expose Anthropic API keys in frontend code.
Injury safety
- Injury screening must remain deterministic.
- Missing screening coverage must be disclosed.
- Never label unmatched exercises as medically safe.
- Never bypass restrictions to improve recommendation quality.
User experience
- Preserve the minimalist visual identity.
- Do not redesign unrelated screens unnecessarily.
- Maintain responsive behavior.
- Keep the interface beginner-friendly.
Codex workflow
For each new phase:
1. Inspect existing code and SQL contracts.
2. Report findings and proposed changes.
3. Identify potential destructive or schema-changing operations.
4. Wait for approval when required.
5. Implement incrementally.
6. Test existing and new functionality.
7. Report changed files and limitations.
8. Do not start the next phase without approval.
9. CURRENT MASTER STATUS
Area	Status
Phase 1 — Authentication	Complete
Phase 2 — Exercise library	Complete
Phase 3 — Injury profiles and recommendations	Complete
UI simplification	Initial refinement implemented
Personalized onboarding	Planned, implementation unverified
Personal test account reset	Awaiting deletion report and approval
Phase 4 — Routine management	Not started
Phase 5 — Routine checker	Planned
Phase 6 — AI consultation	Planned
Phase 7 — Progress tracking	Planned
Phase 8 — Security and deployment	Planned


IMMEDIATE NEXT ACTIONS
1. Inspect and complete the personalized onboarding implementation.
2. Review the proposed personal account deletion scope.
3. Obtain explicit approval before resetting the test account.
4. Register again and test the complete new-user experience.
5. Review the resulting dashboard and profile persistence.
6. Begin Phase 4 only after these tasks are complete.
Project principle: Build a personalized, safe, reliable fitness platform without sacrificing simplicity, data integrity or user privacy.
