/* Personalized first-run flow; profile answers are saved through the authenticated Supabase Data API. */
(() => {
  'use strict';

  const PROFILE_KEY = 'justdoit_onboarding';
  const STEPS = [
    { title: 'A little about you', description: 'Share only what you are comfortable sharing.' },
    { title: 'Your fitness goals', description: 'Choose every goal you want training to support.' },
    { title: 'Training experience', description: 'This helps the exercise library match its guidance to your experience.' },
    { title: 'Training preferences', description: 'Set the schedule and equipment you can work with.' },
    { title: 'Injuries and limitations', description: 'Your answers are used only with the existing deterministic screening rules.' },
    { title: 'Review your profile', description: 'Check your answers before finishing setup.' },
  ];
  const GOALS = [
    ['build_muscle', 'Build muscle'],
    ['lose_fat', 'Lose fat'],
    ['improve_strength', 'Improve strength'],
    ['improve_endurance', 'Improve endurance'],
    ['general_fitness', 'General fitness'],
  ];
  const AGE_RANGES = [
    ['16-17', '16–17'], ['18-24', '18–24'], ['25-34', '25–34'],
    ['35-44', '35–44'], ['45-54', '45–54'], ['55+', '55+'],
  ];
  const el = {
    screen: document.getElementById('onboardingScreen'),
    step: document.getElementById('onboardingStep'),
    progress: document.getElementById('onboardingProgress'),
    title: document.getElementById('onboardingTitle'),
    description: document.getElementById('onboardingDescription'),
    content: document.getElementById('onboardingContent'),
    status: document.getElementById('onboardingStatus'),
    back: document.getElementById('onboardingBack'),
    next: document.getElementById('onboardingNext'),
    signOut: document.getElementById('onboardingSignOut'),
  };
  let activeUserId = null;
  let profile = {};
  let draft = freshDraft();
  let stepIndex = 0;
  let equipment = [];
  let conditions = [];
  let savedInjuries = [];
  let referencesPromise = null;
  let referencesLoaded = false;
  let busy = false;
  let requestVersion = 0;
  let profileLoaded = false;
  let routing = false;

  // Keep the planner out of view until the user's saved profile has been checked.
  document.body.classList.add('onboarding-checking');
  el.screen.hidden = false;
  el.title.textContent = 'Preparing your profile';
  el.description.textContent = 'Loading your saved setup before opening the planner.';
  el.status.textContent = 'Checking your Supabase profile…';

  function freshDraft() {
    return {
      age_mode: 'range', age: '', age_range: '', height_cm: '', weight_kg: '',
      goals: [], experience: '', equipment_ids: [], equipment_selection_saved: false, days_per_week: '',
      session_duration_min: '', preferred_split: '', injury_answer: 'skipped',
      condition_ids: [], limitation_note: '', current_step: 1,
    };
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]);
  }

  function config() {
    const value = window.JUSTDOIT_CONFIG || {};
    const base = String(value.supabaseUrl || '').replace(/\/+$/, '');
    if (!base || !value.supabasePublishableKey) throw new Error('Supabase configuration is missing. Check config.js.');
    return { base, key: value.supabasePublishableKey };
  }

  async function api(path, options = {}) {
    const auth = window.JustDoItAuth;
    const token = auth?.getAccessToken();
    if (!token) throw new Error('Your session has expired. Sign in again to continue.');
    const settings = config();
    let response;
    try {
      response = await fetch(`${settings.base}${path}`, {
        ...options,
        headers: {
          apikey: settings.key,
          Authorization: `Bearer ${token}`,
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(options.headers || {}),
        },
      });
    } catch (_) {
      throw new Error('Could not connect to Supabase. Check your connection and Project URL.');
    }
    let payload = null;
    try { payload = await response.json(); } catch (_) { /* Some successful responses have no body. */ }
    if (!response.ok) throw new Error(payload?.message || payload?.details || `Supabase request failed (${response.status}).`);
    return payload;
  }

  function userId() { return window.JustDoItAuth?.getUser()?.id || ''; }

  function showStatus(message = '', isError = false) {
    el.status.textContent = message;
    el.status.dataset.error = String(isError);
  }

  async function saveProfile(patch = {}, step = stepIndex + 1, complete = false) {
    const id = userId();
    if (!id || id !== activeUserId) throw new Error('Your account changed. Sign in again before saving.');
    const preferences = {
      ...(profile.preferences && typeof profile.preferences === 'object' ? profile.preferences : {}),
      [PROFILE_KEY]: {
        ...draft,
        current_step: step,
        completed_at: complete ? new Date().toISOString() : null,
        injury_answer: draft.injury_answer || 'skipped',
      },
    };
    await api('/rest/v1/profiles?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ id, ...patch, preferences }),
    });
    profile = { ...profile, ...patch, preferences };
  }

  function hydrateDraft(saved) {
    draft = { ...freshDraft(), ...(saved || {}) };
    draft.goals = Array.isArray(draft.goals) ? draft.goals : [];
    draft.equipment_ids = Array.isArray(draft.equipment_ids) ? draft.equipment_ids.map(Number) : [];
    draft.condition_ids = Array.isArray(draft.condition_ids) ? draft.condition_ids.map(Number) : [];
    if (profile.age) {
      draft.age_mode = 'exact';
      draft.age = String(profile.age);
    }
    draft.height_cm = profile.height_cm == null ? '' : String(profile.height_cm);
    draft.weight_kg = profile.weight_kg == null ? '' : String(profile.weight_kg);
    draft.goals = Array.isArray(profile.goals) && profile.goals.length ? [...profile.goals] : draft.goals;
    draft.experience = profile.experience || draft.experience;
    draft.days_per_week = profile.workouts_per_week == null ? draft.days_per_week : String(profile.workouts_per_week);
    const onboarding = profile.preferences?.[PROFILE_KEY] || {};
    const storedDuration = onboarding.session_duration_min;
    const storedSplit = onboarding.preferred_split;
    draft.session_duration_min = storedDuration == null ? draft.session_duration_min : String(storedDuration);
    draft.preferred_split = storedSplit || draft.preferred_split;
    if (saved?.age_range) { draft.age_mode = 'range'; draft.age_range = saved.age_range; }
    draft.current_step = Math.max(1, Math.min(STEPS.length, Number(saved?.current_step) || 1));
    stepIndex = draft.current_step - 1;
  }

  async function loadProfile() {
    const rows = await api(`/rest/v1/profiles?select=id,display_name,age,height_cm,weight_kg,experience,goals,workout_location,workouts_per_week,preferences&id=eq.${encodeURIComponent(userId())}`);
    if (!Array.isArray(rows)) throw new Error('Supabase returned an invalid profile response.');
    profile = rows[0] || {};
    return profile;
  }

  async function loadReferences() {
    if (!referencesPromise) {
      referencesPromise = Promise.all([
        api('/rest/v1/equipment?select=id,slug,name,category&order=category.asc,name.asc'),
        api('/rest/v1/injury_conditions?select=id,slug,name,body_region,description&order=body_region.asc,name.asc'),
        api('/rest/v1/user_equipment?select=equipment_id'),
        api('/rest/v1/user_injuries?select=id,condition_id,severity,notes,clinician_notes,clinician_blocked_exercise_ids&order=created_at.asc'),
      ]).then(([equipmentRows, conditionRows, equipmentRowsSaved, injuryRows]) => {
        if (![equipmentRows, conditionRows, equipmentRowsSaved, injuryRows].every(Array.isArray)) {
          throw new Error('Supabase returned invalid equipment or injury-profile data.');
        }
        equipment = equipmentRows;
        conditions = conditionRows;
        savedInjuries = injuryRows;
        referencesLoaded = true;
        const savedEquipment = equipmentRowsSaved.map((row) => Number(row.equipment_id));
        if (!draft.equipment_selection_saved) {
          draft.equipment_ids = savedEquipment;
          draft.equipment_selection_saved = true;
        }
        const savedConditionIds = savedInjuries.map((row) => Number(row.condition_id));
        draft.condition_ids = [...new Set([...draft.condition_ids, ...savedConditionIds])];
        if (savedConditionIds.length && draft.injury_answer === 'skipped') draft.injury_answer = 'conditions';
        return true;
      }).catch((error) => {
        referencesPromise = null;
        referencesLoaded = false;
        throw error;
      });
    }
    return referencesPromise;
  }

  function field(label, input, hint = '') {
    return `<label class="onboarding-field"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ''}</label>`;
  }

  function renderBasic() {
    return `
      <div class="onboarding-choice-row" role="radiogroup" aria-label="Age format">
        <label><input type="radio" name="ageMode" value="range" ${draft.age_mode !== 'exact' ? 'checked' : ''}> Age range</label>
        <label><input type="radio" name="ageMode" value="exact" ${draft.age_mode === 'exact' ? 'checked' : ''}> Exact age</label>
      </div>
      ${draft.age_mode === 'exact'
        ? field('Age', `<input name="age" type="number" min="10" max="100" value="${escapeHtml(draft.age)}" placeholder="e.g. 28" inputmode="numeric">`)
        : field('Age range', `<select name="age_range"><option value="">Choose an age range</option>${AGE_RANGES.map(([value, label]) => `<option value="${value}" ${draft.age_range === value ? 'selected' : ''}>${label}</option>`).join('')}</select>`, 'Your age range is stored without calculating an exact age.')}
      <div class="onboarding-field-grid">
        ${field('Height · optional', `<input name="height_cm" type="number" min="50" max="260" step="0.1" value="${escapeHtml(draft.height_cm)}" placeholder="cm" inputmode="decimal">`)}
        ${field('Weight · optional', `<input name="weight_kg" type="number" min="20" max="500" step="0.1" value="${escapeHtml(draft.weight_kg)}" placeholder="kg" inputmode="decimal">`)}
      </div>`;
  }

  function renderGoals() {
    return `<div class="onboarding-option-list">${GOALS.map(([value, label]) => `
      <label class="onboarding-option"><input type="checkbox" name="goal" value="${value}" ${draft.goals.includes(value) ? 'checked' : ''}><span>${label}</span></label>`).join('')}</div>`;
  }

  function renderExperience() {
    return `<div class="onboarding-option-list onboarding-levels">${[
      ['beginner', 'Beginner', 'New to structured training or returning after a long break.'],
      ['intermediate', 'Intermediate', 'Comfortable with consistent training and common movements.'],
      ['advanced', 'Advanced', 'Experienced with structured progression and training volume.'],
    ].map(([value, label, help]) => `
      <label class="onboarding-option onboarding-level"><input type="radio" name="experience" value="${value}" ${draft.experience === value ? 'checked' : ''}><span><strong>${label}</strong><small>${help}</small></span></label>`).join('')}</div>`;
  }

  function renderPreferences() {
    const grouped = equipment.reduce((result, item) => {
      const group = item.category || 'Other';
      (result[group] ||= []).push(item);
      return result;
    }, {});
    return `
      <div class="onboarding-field-grid">
        ${field('Training days per week', `<select name="days_per_week"><option value="">Choose days</option>${[1,2,3,4,5,6,7].map((v) => `<option value="${v}" ${draft.days_per_week === String(v) ? 'selected' : ''}>${v} ${v === 1 ? 'day' : 'days'}</option>`).join('')}</select>`)}
        ${field('Preferred session duration', `<select name="session_duration_min"><option value="">Choose duration</option>${[30,45,60,75,90,120].map((v) => `<option value="${v}" ${draft.session_duration_min === String(v) ? 'selected' : ''}>${v} minutes</option>`).join('')}</select>`)}
        ${field('Preferred training split', `<select name="preferred_split"><option value="">Choose a split</option><option value="ppl" ${draft.preferred_split === 'ppl' ? 'selected' : ''}>Push / Pull / Legs</option><option value="upperLower" ${draft.preferred_split === 'upperLower' ? 'selected' : ''}>Upper / Lower</option><option value="fourDay" ${draft.preferred_split === 'fourDay' ? 'selected' : ''}>4-Day Split</option><option value="custom" ${draft.preferred_split === 'custom' ? 'selected' : ''}>Custom Split</option></select>`)}
      </div>
      <fieldset class="onboarding-equipment"><legend>Available equipment</legend>
        ${equipment.length ? `<div class="onboarding-equipment-groups">${Object.entries(grouped).map(([group, items]) => `
          <div><h3>${escapeHtml(group)}</h3>${items.map((item) => `<label class="onboarding-option"><input type="checkbox" name="equipment" value="${Number(item.id)}" ${draft.equipment_ids.includes(Number(item.id)) ? 'checked' : ''}><span>${escapeHtml(item.name)}</span></label>`).join('')}</div>`).join('')}</div>
        ` : '<p class="onboarding-help">No equipment options are available from the database. You can continue without selecting equipment.</p>'}
      </fieldset>`;
  }

  function renderInjuries() {
    if (!conditions.length) return '<p class="onboarding-help">No injury conditions are available from the database right now. You can skip this question and update your profile later.</p>';
    const groups = conditions.reduce((result, condition) => {
      (result[condition.body_region || 'other'] ||= []).push(condition);
      return result;
    }, {});
    const existingIds = new Set(savedInjuries.map((row) => Number(row.condition_id)));
    const hasExisting = existingIds.size > 0;
    return `
      <fieldset class="onboarding-injury-answer"><legend>Choose one</legend>
        <label class="onboarding-option"><input type="radio" name="injury_answer" value="conditions" ${draft.injury_answer === 'conditions' ? 'checked' : ''}><span>I want to record one or more conditions</span></label>
        <label class="onboarding-option ${hasExisting ? 'is-disabled' : ''}"><input type="radio" name="injury_answer" value="none" ${draft.injury_answer === 'none' ? 'checked' : ''} ${hasExisting ? 'disabled' : ''}><span>I have no current injuries or limitations${hasExisting ? '<small>Saved conditions are already active. They will remain in place; manage them in Injury Profile after setup.</small>' : ''}</span></label>
        <label class="onboarding-option"><input type="radio" name="injury_answer" value="skipped" ${draft.injury_answer === 'skipped' ? 'checked' : ''}><span>Prefer not to answer now</span></label>
      </fieldset>
      <p class="onboarding-help">Skipping is not treated as having no injuries. Exercise screening remains incomplete until you add a profile.</p>
      ${draft.injury_answer === 'conditions' ? `<div class="onboarding-injury-groups">${Object.entries(groups).map(([region, items]) => `
        <fieldset class="injury-condition-group"><legend>${escapeHtml(region.replace(/_/g, ' '))}</legend>
          ${items.map((condition) => {
            const id = Number(condition.id);
            const existing = existingIds.has(id);
            return `<label class="injury-condition-option"><input type="checkbox" name="condition" value="${id}" ${draft.condition_ids.includes(id) ? 'checked' : ''} ${existing ? 'disabled' : ''}><span><strong>${escapeHtml(condition.name)}</strong>${condition.description ? `<small>${escapeHtml(condition.description)}</small>` : ''}${existing ? '<small>Already saved and active</small>' : ''}</span></label>`;
          }).join('')}
        </fieldset>`).join('')}</div>` : ''}
      ${field('Additional limitation notes · optional', `<textarea name="limitation_note" rows="3" maxlength="1000">${escapeHtml(draft.limitation_note)}</textarea>`, 'Notes are saved for your reference; they do not change exercise screening. Select a listed condition for rule-based screening.')}
      <p class="onboarding-safety-note">Exercise screening is informational, can be incomplete when database rules are missing, and does not replace advice from a qualified healthcare professional.</p>`;
  }

  function answerSummary() {
    const goalNames = draft.goals.map((goal) => GOALS.find(([value]) => value === goal)?.[1]).filter(Boolean);
    const age = draft.age_mode === 'exact' ? (draft.age ? `${draft.age} years old` : 'Not provided') : (AGE_RANGES.find(([value]) => value === draft.age_range)?.[1] || 'Not provided');
    const equipmentNames = draft.equipment_ids.map((id) => equipment.find((item) => Number(item.id) === id)?.name).filter(Boolean);
    const conditionNames = draft.condition_ids.map((id) => conditions.find((item) => Number(item.id) === id)?.name).filter(Boolean);
    const injuryAnswer = draft.injury_answer === 'none' ? 'No current injuries or limitations reported'
      : draft.injury_answer === 'conditions' ? conditionNames.join(', ') || 'No listed condition selected'
        : 'Not answered; exercise screening is not based on an injury-free assumption';
    const editSteps = [0, 0, 0, 1, 2, 3, 3, 4];
    const rows = [
      ['Age', age],
      ['Height', draft.height_cm ? `${draft.height_cm} cm` : 'Not provided'],
      ['Weight', draft.weight_kg ? `${draft.weight_kg} kg` : 'Not provided'],
      ['Goals', goalNames.join(', ') || 'None selected'],
      ['Experience', draft.experience || 'Not selected'],
      ['Equipment', equipmentNames.join(', ') || 'Not selected'],
      ['Training schedule', `${draft.days_per_week || '—'} days · ${draft.session_duration_min || '—'} minutes · ${draft.preferred_split || 'No split selected'}`],
      ['Injuries and limitations', injuryAnswer],
    ];
    return `<dl class="onboarding-review">${rows.map(([label, value], index) => `
      <div class="onboarding-review-row"><dt>${label}</dt><dd>${escapeHtml(value)}</dd><button type="button" class="onboarding-edit" data-edit-step="${editSteps[index]}">Edit</button></div>`).join('')}</dl>`;
  }

  function render() {
    const step = STEPS[stepIndex];
    el.step.textContent = `STEP ${stepIndex + 1} OF ${STEPS.length}`;
    el.progress.style.width = `${((stepIndex + 1) / STEPS.length) * 100}%`;
    el.progress.setAttribute('aria-valuenow', String(stepIndex + 1));
    el.title.textContent = step.title;
    el.description.textContent = step.description;
    el.back.disabled = busy || stepIndex === 0;
    el.back.hidden = false;
    el.next.hidden = false;
    el.next.disabled = busy;
    el.next.textContent = busy ? 'Saving…' : (stepIndex === STEPS.length - 1 ? 'Complete setup' : 'Continue');
    el.content.classList.remove('onboarding-enter');
    void el.content.offsetWidth;
    el.content.classList.add('onboarding-enter');
    if (stepIndex === 0) el.content.innerHTML = renderBasic();
    else if (stepIndex === 1) el.content.innerHTML = renderGoals();
    else if (stepIndex === 2) el.content.innerHTML = renderExperience();
    else if (stepIndex === 3) el.content.innerHTML = renderPreferences();
    else if (stepIndex === 4) el.content.innerHTML = renderInjuries();
    else el.content.innerHTML = answerSummary();
    el.content.querySelectorAll('[data-edit-step]').forEach((button) => {
      button.addEventListener('click', () => goToStep(Number(button.dataset.editStep)));
    });
    showStatus();
  }

  function captureStep() {
    const content = el.content;
    const value = (name) => content.querySelector(`[name="${name}"]:checked`)?.value
      ?? content.querySelector(`[name="${name}"]`)?.value ?? '';
    if ((stepIndex === 3 || stepIndex === 4) && !referencesLoaded) {
      throw new Error('Exercise reference data is still unavailable. Retry this step before continuing.');
    }
    if (stepIndex === 0) {
      draft.age_mode = value('ageMode') || 'range';
      draft.age = draft.age_mode === 'exact' ? value('age') : '';
      draft.age_range = draft.age_mode === 'range' ? value('age_range') : '';
      draft.height_cm = value('height_cm');
      draft.weight_kg = value('weight_kg');
      if (draft.age_mode === 'exact' && !draft.age) throw new Error('Enter your age or choose an age range.');
      if (draft.age_mode === 'exact' && (!Number.isInteger(Number(draft.age)) || Number(draft.age) < 10 || Number(draft.age) > 100)) throw new Error('Enter a whole-number age between 10 and 100, or choose an age range.');
      if (draft.age_mode === 'range' && !draft.age_range) throw new Error('Choose an age range or switch to exact age.');
      if (draft.height_cm && (Number(draft.height_cm) < 50 || Number(draft.height_cm) > 260)) throw new Error('Enter a height between 50 and 260 cm.');
      if (draft.weight_kg && (Number(draft.weight_kg) < 20 || Number(draft.weight_kg) > 500)) throw new Error('Enter a weight between 20 and 500 kg.');
    } else if (stepIndex === 1) {
      draft.goals = [...content.querySelectorAll('[name="goal"]:checked')].map((input) => input.value);
      if (!draft.goals.length) throw new Error('Choose at least one fitness goal.');
    } else if (stepIndex === 2) {
      draft.experience = value('experience');
      if (!['beginner', 'intermediate', 'advanced'].includes(draft.experience)) throw new Error('Choose your training experience level.');
    } else if (stepIndex === 3) {
      draft.equipment_ids = [...content.querySelectorAll('[name="equipment"]:checked')].map((input) => Number(input.value));
      draft.equipment_selection_saved = true;
      draft.days_per_week = value('days_per_week');
      draft.session_duration_min = value('session_duration_min');
      draft.preferred_split = value('preferred_split');
      if (!draft.days_per_week || !draft.session_duration_min || !draft.preferred_split) throw new Error('Choose training days, session duration, and a preferred split.');
    } else if (stepIndex === 4) {
      draft.injury_answer = value('injury_answer') || 'skipped';
      const newlySelected = [...content.querySelectorAll('[name="condition"]:checked')].map((input) => Number(input.value));
      draft.condition_ids = [...new Set([...savedInjuries.map((row) => Number(row.condition_id)), ...newlySelected])];
      draft.limitation_note = value('limitation_note').trim();
      if (draft.injury_answer === 'conditions' && draft.condition_ids.length === 0 && !draft.limitation_note) {
        throw new Error('Select a listed condition, add a limitation note, or choose “Prefer not to answer now.”');
      }
      if (draft.injury_answer === 'none' && draft.limitation_note) {
        throw new Error('Choose “Prefer not to answer now” if you have a limitation to note.');
      }
      if (savedInjuries.length && draft.injury_answer === 'none') {
        throw new Error('Your saved conditions remain active. Manage them in Injury Profile after setup.');
      }
    }
  }

  function profilePatchForCurrentStep() {
    if (stepIndex === 0) return {
      age: draft.age_mode === 'exact' && draft.age ? Number(draft.age) : null,
      height_cm: draft.height_cm ? Number(draft.height_cm) : null,
      weight_kg: draft.weight_kg ? Number(draft.weight_kg) : null,
    };
    if (stepIndex === 1) return { goals: draft.goals };
    if (stepIndex === 2) return { experience: draft.experience };
    if (stepIndex === 3) return { workouts_per_week: Number(draft.days_per_week) };
    return {};
  }

  async function saveEquipmentSelection() {
    const id = userId();
    const currentRows = await api('/rest/v1/user_equipment?select=equipment_id');
    if (!Array.isArray(currentRows)) throw new Error('Could not read your saved equipment preferences.');
    const current = new Set(currentRows.map((row) => Number(row.equipment_id)));
    const wanted = new Set(draft.equipment_ids);
    for (const oldId of current) {
      if (!wanted.has(oldId)) await api(`/rest/v1/user_equipment?user_id=eq.${encodeURIComponent(id)}&equipment_id=eq.${oldId}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    }
    for (const equipmentId of wanted) {
      if (!current.has(equipmentId)) await api('/rest/v1/user_equipment', {
        method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: id, equipment_id: equipmentId }),
      });
    }
  }

  async function saveInjurySelection() {
    const id = userId();
    const currentRows = await api('/rest/v1/user_injuries?select=id,condition_id,severity,notes,clinician_notes,clinician_blocked_exercise_ids');
    if (!Array.isArray(currentRows)) throw new Error('Could not read your saved injury profile.');
    const current = new Set(currentRows.map((row) => Number(row.condition_id)));
    for (const conditionId of new Set(draft.condition_ids)) {
      if (!current.has(conditionId)) await api('/rest/v1/user_injuries', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: id, condition_id: conditionId }),
      });
    }
  }

  async function saveCurrentStep(nextStep) {
    captureStep();
    if (stepIndex === 3) await saveEquipmentSelection();
    if (stepIndex === 4) await saveInjurySelection();
    const patch = profilePatchForCurrentStep();
    await saveProfile(patch, nextStep);
  }

  async function goToStep(target) {
    if (busy || target < 0 || target >= STEPS.length) return;
    if (target > stepIndex) return;
    try {
      busy = true;
      el.back.disabled = true;
      el.next.disabled = true;
      captureStep();
      await saveProfile(profilePatchForCurrentStep(), target + 1);
      if (target === 3 || target === 4) await loadReferences();
      stepIndex = target;
      draft.current_step = target + 1;
      render();
    } catch (error) {
      showStatus(error.message, true);
    } finally {
      busy = false;
      el.back.disabled = stepIndex === 0;
      el.next.disabled = false;
      el.next.textContent = stepIndex === STEPS.length - 1 ? 'Complete setup' : 'Continue';
    }
  }

  async function continueFlow() {
    if (busy) return;
    try {
      busy = true;
      el.back.disabled = true;
      el.next.disabled = true;
      el.next.textContent = 'Saving…';
      showStatus('Saving your progress…');
      if ((stepIndex === 3 || stepIndex === 4) && !referencesLoaded) await loadReferences();
      if (stepIndex === STEPS.length - 1) {
        await saveProfile({}, STEPS.length, true);
        document.body.classList.remove('onboarding-active', 'onboarding-checking');
        el.screen.hidden = true;
        window.dispatchEvent(new CustomEvent('justdoit-onboarding-completed', { detail: { userId: activeUserId } }));
        return;
      }
      await saveCurrentStep(stepIndex + 2);
      stepIndex += 1;
      draft.current_step = stepIndex + 1;
      render();
      if (stepIndex === 3 || stepIndex === 4) {
        await loadReferences();
        render();
      }
    } catch (error) {
      showStatus(error.message || 'Could not save your progress. Please try again.', true);
    } finally {
      busy = false;
      el.back.disabled = stepIndex === 0;
      el.next.disabled = false;
      el.next.textContent = stepIndex === STEPS.length - 1 ? 'Complete setup' : 'Continue';
    }
  }

  async function goBack() {
    if (busy || stepIndex === 0) return;
    try {
      busy = true;
      el.back.disabled = true;
      el.next.disabled = true;
      captureStep();
      await saveProfile(profilePatchForCurrentStep(), stepIndex + 1);
      stepIndex -= 1;
      draft.current_step = stepIndex + 1;
      render();
    } catch (error) {
      showStatus(error.message, true);
    } finally {
      busy = false;
      el.back.disabled = stepIndex === 0;
      el.next.disabled = false;
    }
  }

  function hideOnboarding() {
    el.screen.hidden = true;
    document.body.classList.remove('onboarding-active', 'onboarding-checking');
  }

  async function routeUser() {
    const id = userId();
    if (!id) {
      requestVersion += 1;
      activeUserId = null;
      profileLoaded = false;
      routing = false;
      hideOnboarding();
      return;
    }
    if (id === activeUserId && (profileLoaded || routing)) return;
    const version = ++requestVersion;
    if (id !== activeUserId) {
      referencesPromise = null;
      referencesLoaded = false;
      equipment = [];
      conditions = [];
      savedInjuries = [];
    }
    activeUserId = id;
    profileLoaded = false;
    routing = true;
    document.body.classList.add('onboarding-checking');
    try {
      profile = await loadProfile();
      if (version !== requestVersion || id !== userId()) return;
      const saved = profile.preferences?.[PROFILE_KEY] || {};
      if (saved.completed_at) {
        profileLoaded = true;
        hideOnboarding();
        return;
      }
      hydrateDraft(saved);
      el.screen.hidden = false;
      document.body.classList.add('onboarding-active');
      if (stepIndex === 3 || stepIndex === 4) await loadReferences();
      if (version !== requestVersion || id !== userId()) return;
      profileLoaded = true;
      render();
    } catch (error) {
      if (version !== requestVersion || id !== userId()) return;
      el.screen.hidden = false;
      document.body.classList.add('onboarding-active');
      el.step.textContent = 'PROFILE SETUP';
      el.title.textContent = 'We could not load your profile';
      el.description.textContent = 'Your onboarding answers remain in Supabase. Check your connection and try again.';
      el.content.innerHTML = '<button type="button" class="btn-primary" id="onboardingRetry">Try again</button>';
      el.back.hidden = true;
      el.next.hidden = true;
      document.getElementById('onboardingRetry').addEventListener('click', () => routeUser());
      showStatus(error.message, true);
    } finally {
      if (version === requestVersion) routing = false;
    }
  }

  el.content.addEventListener('change', (event) => {
    if (event.target.name === 'ageMode') {
      draft.age_mode = event.target.value;
      draft.age = '';
      draft.age_range = '';
      render();
    } else if (event.target.name === 'injury_answer') {
      draft.injury_answer = event.target.value;
      if (draft.injury_answer !== 'conditions') {
        draft.condition_ids = savedInjuries.map((row) => Number(row.condition_id));
      }
      captureStepSafe();
      render();
    }
  });

  function captureStepSafe() {
    try { captureStep(); } catch (_) { /* Keep the current visual selection while the user is still editing. */ }
  }

  el.next.addEventListener('click', continueFlow);
  el.back.addEventListener('click', goBack);
  el.signOut.addEventListener('click', () => document.getElementById('signOutBtn')?.click());
  window.addEventListener('justdoit-auth-ready', routeUser);
  window.addEventListener('justdoit-auth-changed', routeUser);
  // Auth may already be ready before this script is evaluated in an alternate static host.
  setTimeout(routeUser, 0);
})();
