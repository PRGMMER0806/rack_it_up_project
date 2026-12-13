/**
 * Adaptive Edutainment OTT Frontend Controller
 * Keeps layout structure & base color palette invariant while dynamically
 * applying Backend AI Agent ThemeManifest (fonts, ambient texture, emblem,
 * card frame geometry, images, emojis, and character microcopy).
 */

const state = {
  sessionId: null,
  mode: "text",
  profile: {},
  theme: null,
  catalog: null,
  learningPlan: null,
  knowledgeProgress: {},
  activeItem: null,
  activeFilter: "all",
  searchQuery: "",
  completedIds: new Set(),
  voice: new window.VoiceBridge(),
  busy: false,
};

function integrationLearnerId() {
  let id = localStorage.getItem("vidhatri_integration_learner_id");
  if (!id) {
    id = `learner_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
    localStorage.setItem("vidhatri_integration_learner_id", id);
  }
  return id;
}

const els = {
  appShell: document.getElementById("app-shell"),
  ambientBg: document.getElementById("theme-ambient-bg"),
  overlay: document.getElementById("onboarding-overlay"),
  modeSelectView: document.getElementById("mode-select-view"),
  conversationView: document.getElementById("conversation-view"),
  synthesizingView: document.getElementById("synthesizing-view"),
  chooseTextMode: document.getElementById("choose-text-mode"),
  chooseVoiceMode: document.getElementById("choose-voice-mode"),
  convModeLabel: document.getElementById("conv-mode-label"),
  convVibePill: document.getElementById("conv-vibe-pill"),
  btnLaunchNow: document.getElementById("btn-launch-now"),
  btnSwitchMode: document.getElementById("btn-switch-mode"),
  btnBackMode: document.getElementById("btn-back-mode"),
  voiceStage: document.getElementById("voice-stage"),
  btnMicToggle: document.getElementById("btn-mic-toggle"),
  voiceStatusText: document.getElementById("voice-status-text"),
  chkTts: document.getElementById("chk-tts"),
  chatMessages: document.getElementById("chat-messages"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  chatSendBtn: document.getElementById("chat-send-btn"),

  // OTT Shell elements
  dynamicGoogleFonts: document.getElementById("dynamic-google-fonts"),
  themeRibbon: document.getElementById("theme-ribbon"),
  ribbonThemeName: document.getElementById("ribbon-theme-name"),
  ribbonMeta: document.getElementById("ribbon-meta"),
  shelvesContainer: document.getElementById("shelves-container"),
  heroImage: document.getElementById("hero-image"),
  heroEmblemPanel: document.getElementById("hero-emblem-panel"),
  heroEmblemImg: document.getElementById("hero-emblem-img"),
  btnHeroPrimary: document.getElementById("btn-hero-primary"),
  btnHeroSecondary: document.getElementById("btn-hero-secondary"),
  searchInput: document.getElementById("ui-search-input"),
  btnRecalibrate: document.getElementById("btn-recalibrate"),

  // Modal & Inspector
  itemModal: document.getElementById("item-modal"),
  btnModalClose: document.getElementById("btn-modal-close"),
  btnModalStart: document.getElementById("btn-modal-start"),
  btnModalComplete: document.getElementById("btn-modal-complete"),
  inspectorDrawer: document.getElementById("inspector-drawer"),
  btnInspector: document.getElementById("btn-inspector"),
  btnCloseInspector: document.getElementById("btn-close-inspector"),
  inspectorProfileJson: document.getElementById("inspector-profile-json"),
  inspectorThemeJson: document.getElementById("inspector-theme-json"),
  toastContainer: document.getElementById("toast-container"),
  providerBadge: document.getElementById("ui-provider-badge"),
};

function showToast(emoji, headline, message) {
  const item = document.createElement("div");
  item.className = "toast-item";
  item.innerHTML = `
    <span class="toast-emoji">${escapeHtml(emoji)}</span>
    <div>
      <div class="toast-headline">${escapeHtml(headline)}</div>
      <div class="toast-msg">${escapeHtml(message)}</div>
    </div>
  `;
  els.toastContainer.appendChild(item);
  setTimeout(() => item.remove(), 4200);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------------- Onboarding Flow ----------------
async function startOnboarding(mode) {
  state.mode = mode;
  state.learningPlan = null;
  state.knowledgeProgress = {};
  els.modeSelectView.classList.add("hidden");
  els.synthesizingView.classList.add("hidden");
  els.conversationView.classList.remove("hidden");
  els.btnLaunchNow.classList.add("hidden");
  els.convVibePill.textContent = "Mood: Getting to know you";
  els.chatMessages.innerHTML = "";
  updateModeUI();

  try {
    const resp = await fetch("/api/session/start", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Learner-Id": integrationLearnerId() },
      body: JSON.stringify({ mode }),
    });
    const data = await resp.json();
    state.sessionId = data.session_id;
    state.profile = data.profile;
    els.providerBadge.textContent = `AI: ${data.ai_provider}`;
    appendChatBubble("assistant", data.opening_message);
    if (state.mode === "voice" && els.chkTts.checked) {
      state.voice.speak(data.opening_message);
    }
    updateInspector();
  } catch (err) {
    appendChatBubble("assistant", "Hey! Looks like the server hiccuped—refresh or retry in a second.");
  }
}

function updateModeUI() {
  if (state.mode === "voice") {
    els.convModeLabel.textContent = "Voice Conversation Mode";
    els.voiceStage.classList.remove("hidden");
    els.chatInput.placeholder = "Or type a reply anytime...";
  } else {
    els.convModeLabel.textContent = "Text Conversation Mode";
    els.voiceStage.classList.add("hidden");
    els.chatInput.placeholder = "Chat naturally with Kai...";
    state.voice.stopListening();
    state.voice.stopSpeaking();
  }
}

function appendChatBubble(role, text) {
  const div = document.createElement("div");
  div.className = `chat-bubble ${role}`;
  div.textContent = text;
  els.chatMessages.appendChild(div);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
}

async function sendChatMessage(message) {
  const trimmed = message.trim();
  if (!trimmed || state.busy || !state.sessionId) return;

  state.busy = true;
  els.chatSendBtn.disabled = true;
  appendChatBubble("user", trimmed);
  els.chatInput.value = "";

  const typingEl = document.createElement("div");
  typingEl.className = "chat-bubble assistant";
  typingEl.textContent = "Kai is thinking...";
  els.chatMessages.appendChild(typingEl);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;

  try {
    const resp = await fetch("/api/session/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: state.sessionId, message: trimmed }),
    });
    const data = await resp.json();
    typingEl.remove();

    state.profile = data.profile;
    els.providerBadge.textContent = `AI: ${data.ai_provider}`;
    appendChatBubble("assistant", data.reply);
    updateVibePill(data.profile, data.convergence_ready);
    updateInspector();

    if (state.mode === "voice" && els.chkTts.checked) {
      state.voice.speak(data.reply);
    }

    if (data.elicitation_complete) {
      setTimeout(() => runPersonalizationSynthesis(), 1100);
    }
  } catch (err) {
    typingEl.textContent = "Connection blip—try sending that again!";
  } finally {
    state.busy = false;
    els.chatSendBtn.disabled = false;
  }
}

function updateVibePill(profile, convergenceReady) {
  const mood = profile?.mood_sentiment || "curious";
  const score = profile?.convergence_score ?? 0;
  els.convVibePill.textContent = `Mood: ${mood} · Sync ${score}%`;
  if (convergenceReady) {
    els.btnLaunchNow.classList.remove("hidden");
  }
}

async function runPersonalizationSynthesis() {
  state.voice.stopListening();
  els.conversationView.classList.add("hidden");
  els.synthesizingView.classList.remove("hidden");

  try {
    const resp = await fetch("/api/session/personalize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: state.sessionId }),
    });
    const data = await resp.json();
    state.profile = data.profile;
    state.theme = data.theme;
    state.catalog = data.catalog;
    state.learningPlan = data.learning_plan || null;

    applyThemeManifest(data.theme, data.profile);
    renderCatalog(data.catalog, data.theme);
    if (state.learningPlan) refreshIntegrationProgress();
    updateInspector();

    els.providerBadge.textContent = `AI: ${data.ai_provider} · Images: ${data.image_provider}`;
    els.overlay.classList.add("hidden");

    showToast(
      data.theme.emojis.ack_success,
      data.theme.microcopy.ack_success,
      data.theme.voice_persona.intro_announcement
    );
    if (state.mode === "voice" && els.chkTts.checked) {
      state.voice.speak(data.theme.voice_persona.intro_announcement, {
        pitch: data.theme.voice_persona.pitch,
        rate: data.theme.voice_persona.rate,
      });
    }
  } catch (err) {
    els.synthesizingView.classList.add("hidden");
    els.conversationView.classList.remove("hidden");
    appendChatBubble("assistant", "Hit a snag generating the theme—send another quick message to retry.");
  }
}

// ---------------- High-Impact Visual Skinning (Invariant Palette & Layout) ----------------
function applyThemeManifest(theme, profile) {
  // 1. Dynamically inject Google Fonts requested by Backend AI Agent
  const dFont = encodeURIComponent(theme.font_display).replace(/%20/g, "+");
  const bFont = encodeURIComponent(theme.font_body).replace(/%20/g, "+");
  els.dynamicGoogleFonts.href =
    `https://fonts.googleapis.com/css2?family=${dFont}:wght@400;600;700&family=${bFont}:wght@400;500;600;700&display=swap`;

  const root = document.documentElement.style;
  root.setProperty("--font-display", `"${theme.font_display}", sans-serif`);
  root.setProperty("--font-body", `"${theme.font_body}", sans-serif`);

  const v = theme.visuals || {};
  root.setProperty("--display-transform", v.display_transform || "none");
  root.setProperty("--display-tracking", v.display_tracking || "0.02em");

  // 2. Apply dynamic ambient SVG texture & card framing geometry
  if (v.ambient_pattern_url) {
    els.ambientBg.style.backgroundImage = `url("${v.ambient_pattern_url}")`;
  }
  els.appShell.setAttribute("data-frame", v.card_frame_style || "frame-default");

  // 3. Apply Hero Crest Emblem visual
  if (v.hero_emblem_url) {
    els.heroEmblemImg.src = v.hero_emblem_url;
    els.heroEmblemPanel.classList.remove("hidden");
    setText("ui-emblem-role", `${theme.emojis.brand} ${theme.persona_role}`);
    setText("ui-emblem-mood", `Callsign: ${theme.user_callsign} · Mood: ${profile.mood_sentiment || "curious"}`);
  }

  // 4. Swap Emojis & Character Microcopy
  const e = theme.emojis;
  const m = theme.microcopy;

  setText("ui-brand-emoji", e.brand);
  setText("ui-brand-title", m.brand_title);
  setText("ui-brand-subtitle", m.brand_subtitle);

  setText("ui-nav-home-emoji", e.nav_home);
  setText("ui-nav-home", m.nav_home);
  setText("ui-nav-library-emoji", e.nav_library);
  setText("ui-nav-library", m.nav_library);
  setText("ui-nav-missions-emoji", e.nav_missions);
  setText("ui-nav-missions", m.nav_missions);
  setText("ui-nav-recalibrate-emoji", e.nav_recalibrate);
  setText("ui-nav-recalibrate", m.nav_recalibrate);

  els.searchInput.placeholder = m.search_placeholder;
  setText("ui-status-emoji", e.status);
  setText("ui-status-text", m.status_badge);

  setText("ui-hero-eyebrow", m.hero_eyebrow);
  setText("ui-hero-cta-emoji", e.video);
  setText("ui-hero-primary-cta", m.hero_primary_cta);
  setText("ui-hero-sec-emoji", e.article);
  setText("ui-hero-secondary-cta", m.hero_secondary_cta);

  setText("ui-modal-start-btn", m.modal_start_btn);
  setText("ui-modal-complete-btn", m.modal_complete_btn);
  setText("ui-footer-tagline", m.footer_tagline);

  els.themeRibbon.classList.remove("hidden");
  els.ribbonThemeName.textContent = `${e.brand} ${theme.theme_name}`;
  els.ribbonMeta.textContent =
    `Motif: ${(v.visual_motif || "custom").toUpperCase()} · Frame: ${v.card_frame_style || "default"} · Fonts: ${theme.font_display} / ${theme.font_body} · ${profile.interest_domain} × ${profile.target_subject}`;
}

function setText(id, val) {
  const node = document.getElementById(id);
  if (node && val !== undefined) node.textContent = val;
}

// ---------------- OTT Catalog Rendering ----------------
function renderCatalog(catalog, theme) {
  if (state.learningPlan?.modules?.length) {
    renderIntegratedLearningPath(state.learningPlan, theme);
    return;
  }
  const hero = catalog.hero_item;
  els.heroImage.src = hero.image_url;
  els.heroImage.onerror = () => {
    els.heroImage.onerror = null;
    els.heroImage.src = hero.fallback_svg_url;
  };
  setText("ui-hero-title", hero.title);
  setText("ui-hero-hook", hero.thematic_hook || hero.summary);

  els.btnHeroPrimary.onclick = () => openItemModal(hero);
  els.btnHeroSecondary.onclick = () => {
    const firstArticle = catalog.shelves.find((s) => s.id === "articles")?.items?.[0] || hero;
    openItemModal(firstArticle);
  };

  renderShelves();
}

function safeResourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "#";
  } catch {
    return "#";
  }
}

function renderIntegratedLearningPath(plan, theme) {
  const subject = plan.topic?.title || state.profile.target_subject || "Your learning path";
  setText("ui-hero-title", subject);
  setText("ui-hero-hook", `${plan.modules.length} ordered modules · Resources tailored to ${state.profile.academic_level || "your level"}`);
  els.btnHeroPrimary.onclick = () => document.querySelector(".integrated-module")?.scrollIntoView({ behavior: "smooth" });
  els.btnHeroSecondary.onclick = () => document.querySelector(".integrated-module")?.querySelector("a.activity-launch")?.click();
  els.shelvesContainer.innerHTML = `
    <section class="integrated-plan-intro">
      <div class="shelf-header"><span class="shelf-emoji">${escapeHtml(theme.emojis.video)}</span><h2 class="shelf-title">${escapeHtml(state.profile.interest_domain ? `${state.profile.interest_domain} learning path` : "Your learning path")}</h2></div>
      <p>${escapeHtml(plan.goal || "A sequenced path based on your background and study goal.")}</p>
      <div class="integration-status">Knowledge graph: ${escapeHtml(String(plan.sequence.length))} concepts · Resource-ready modules: ${escapeHtml(String(plan.resources_ready))}</div>
    </section>
    <div class="integrated-module-list"></div>`;
  const list = els.shelvesContainer.querySelector(".integrated-module-list");
  for (const [index, module] of plan.modules.entries()) {
    const node = document.createElement("article");
    node.className = "integrated-module";
    const resources = module.resources?.shelves || [];
    const artwork = new URLSearchParams({ title: module.title, interest: state.profile.interest_domain || "Learning",
      subject, motif: theme.visuals?.visual_motif || "generic", fmt: "module", kind: "card" });
    const sourceStatuses = module.resources?.sources_status || [];
    const youtubeUnavailable = sourceStatuses.some((source) => source.source === "YouTube Data API v3" && !source.ok);
    const tavilyUnavailable = sourceStatuses.some((source) => source.source === "Tavily Search API" && !source.ok);
    const resourceMarkup = resources.map((shelf) => {
      const items = (shelf.items || []).slice(0, 4);
      if (!items.length) {
        const videoShelf = ["lecture_playlists", "extra_informative_videos", "shorts"].includes(shelf.category);
        const webShelf = ["blogs", "articles"].includes(shelf.category);
        const unavailable = videoShelf ? youtubeUnavailable : webShelf ? tavilyUnavailable : false;
        const emptyMessage = unavailable ? "This resource provider is unavailable. Check its API key and quota." : "No suitable results returned for this module yet.";
        return `<section class="module-resource-shelf empty"><h4>${escapeHtml(shelf.label || shelf.category)}</h4><p>${escapeHtml(emptyMessage)}</p></section>`;
      }
      return `<section class="module-resource-shelf"><h4>${escapeHtml(shelf.label || shelf.category)}</h4><ul>${items.map((item) => `<li><a href="${escapeHtml(safeResourceUrl(item.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a><span>${escapeHtml(item.summary || "")}</span></li>`).join("")}</ul></section>`;
    }).join("");
    const firstConcept = module.concept_ids?.[0] || "";
    const moduleScores = (module.concept_ids || []).map((id) => state.knowledgeProgress[id]?.masteryEstimate || 0);
    const averageMastery = moduleScores.length ? Math.round(moduleScores.reduce((a, b) => a + b, 0) / moduleScores.length) : 0;
    const activities = (module.activity_levels || []).map((level) => {
      const params = new URLSearchParams({ integration: "1", session_id: state.sessionId,
        learner_id: plan.learner_id, topic_id: plan.topic_id, concept_id: firstConcept,
        concept_ids: module.concept_ids.join(","), module_id: module.id, activity_type: level, topic: subject });
      return `<a class="activity-launch" href="/activities/?${escapeHtml(params.toString())}" target="_blank" rel="noopener">${escapeHtml(level[0].toUpperCase() + level.slice(1))} activity ↗</a>`;
    }).join("");
    node.innerHTML = `
      <img class="module-banner" src="/api/art?${escapeHtml(artwork.toString())}" alt="${escapeHtml(`${module.title} learning artwork`)}" loading="lazy">
      <div class="module-heading"><div><span class="module-index">MODULE ${String(index + 1).padStart(2, "0")}</span><h3>${escapeHtml(module.title)}</h3></div><span class="module-count">${module.concept_ids.length} concept${module.concept_ids.length === 1 ? "" : "s"}</span></div>
      <p class="module-description">${escapeHtml(module.description)}</p>
      <div class="module-concepts">${module.concept_ids.map((id) => { const concept = plan.sequence.find((item) => item.id === id); return `<span>${escapeHtml(concept?.title || id)}</span>`; }).join("")}</div>
      <div class="module-mastery"><span>Knowledge Tracker mastery</span><strong>${averageMastery}%</strong><div><i style="width:${averageMastery}%"></i></div></div>
      <div class="module-resource-state">${module.resources?.status === "ready" ? `${module.resources.total_items} curated resources · ${module.resources.from_cache ? "recent cache" : "fresh search"}` : module.resources?.status === "no_results" ? "No matching resources returned for this module." : "Resource service unavailable."}</div>
      <div class="module-resources">${resourceMarkup || "<p>No matching resources were returned for this module yet.</p>"}</div>
      <div class="module-activities"><strong>Practice and send evaluated evidence to your Knowledge Tracker</strong><div>${activities}</div></div>
      <div class="module-game-entry"><button type="button" class="journey-launch" data-journey-module="${escapeHtml(module.id)}">Enter Aetheria mission ↗</button><span>Mission rewards unlock after the Knowledge Tracker confirms successful activity evidence.</span></div>`;
    list.appendChild(node);
  }
}

async function refreshIntegrationProgress() {
  if (!state.learningPlan || !state.sessionId) return;
  try {
    const response = await fetch(`/api/integration/progress?session_id=${encodeURIComponent(state.sessionId)}`);
    if (!response.ok) return;
    const progress = await response.json();
    state.knowledgeProgress = progress.overall_mastery || {};
    if (state.theme) renderIntegratedLearningPath(state.learningPlan, state.theme);
  } catch { /* Progress is refreshed when the tracker is available again. */ }
}


const journeyOverlay = document.getElementById("journey-overlay");
const journeyFrame = document.getElementById("journey-frame");
function closeJourney() {
  if (!journeyOverlay || !journeyFrame) return;
  journeyOverlay.classList.add("hidden");
  journeyFrame.src = "about:blank";
}
document.getElementById("journey-close")?.addEventListener("click", closeJourney);
journeyOverlay?.addEventListener("click", (event) => { if (event.target === journeyOverlay) closeJourney(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeJourney(); });
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-journey-module]");
  if (!button || !state.learningPlan || !state.sessionId || !journeyOverlay || !journeyFrame) return;
  const params = new URLSearchParams({
    session_id: state.sessionId,
    topicId: state.learningPlan.topic_id,
    topic: state.learningPlan.topic?.title || state.profile.target_subject || "Learning Journey",
    module_id: button.dataset.journeyModule,
    learner_id: state.learningPlan.learner_id || "",
  });
  journeyFrame.src = `/game/?${params.toString()}`;
  journeyOverlay.classList.remove("hidden");
});

window.addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.data?.type !== "vidhatri:activity-tracked" || event.data?.session_id !== state.sessionId) return;
  refreshIntegrationProgress();
});
window.addEventListener("focus", refreshIntegrationProgress);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshIntegrationProgress();
});

function renderShelves() {
  if (!state.catalog || !state.theme) return;
  els.shelvesContainer.innerHTML = "";
  const query = state.searchQuery.toLowerCase();

  for (const shelf of state.catalog.shelves) {
    if (state.activeFilter !== "all" && shelf.id !== state.activeFilter) continue;

    const filteredItems = shelf.items.filter((item) => {
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.concept_tag.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query)
      );
    });
    if (!filteredItems.length) continue;

    const shelfEl = document.createElement("div");
    shelfEl.className = "shelf-block";
    shelfEl.innerHTML = `
      <div class="shelf-header">
        <span class="shelf-emoji">${escapeHtml(shelf.emoji)}</span>
        <h2 class="shelf-title">${escapeHtml(shelf.title)}</h2>
      </div>
      <div class="shelf-grid"></div>
    `;

    const grid = shelfEl.querySelector(".shelf-grid");
    for (const item of filteredItems) {
      grid.appendChild(createCard(item, state.theme));
    }
    els.shelvesContainer.appendChild(shelfEl);
  }

  if (!els.shelvesContainer.children.length) {
    els.shelvesContainer.innerHTML = `
      <div class="empty-placeholder">
        <p>${escapeHtml(state.theme.microcopy.ack_ok)} — nothing matched that filter.</p>
      </div>
    `;
  }
}

function createCard(item, theme) {
  const card = document.createElement("article");
  const isDone = state.completedIds.has(item.id);
  card.className = `ott-card${isDone ? " completed" : ""}`;

  const fmtEmoji =
    item.format === "article"
      ? theme.emojis.article
      : item.format === "lab"
      ? theme.emojis.simulation
      : theme.emojis.video;

  card.innerHTML = `
    <div class="card-thumb-wrap">
      <img class="card-thumb" src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />
      <span class="card-format-pill">${escapeHtml(fmtEmoji)} ${escapeHtml(item.format)}</span>
      <span class="card-duration-pill">${escapeHtml(item.duration_label)}</span>
      ${isDone ? `<span class="card-done-badge">${escapeHtml(theme.emojis.badge)} ${escapeHtml(theme.microcopy.ack_ok)}</span>` : ""}
    </div>
    <div class="card-body">
      <div class="card-concept">${escapeHtml(item.concept_tag)}</div>
      <h3 class="card-title">${escapeHtml(item.title)}</h3>
      <p class="card-hook">${escapeHtml(item.thematic_hook || item.summary)}</p>
    </div>
  `;

  const img = card.querySelector(".card-thumb");
  img.onerror = () => {
    img.onerror = null;
    img.src = item.fallback_svg_url;
  };

  card.addEventListener("click", () => openItemModal(item));
  return card;
}

// ---------------- Placeholder Item Modal & Concept Blueprint ----------------
async function openItemModal(item) {
  state.activeItem = item;
  const t = state.theme;

  const modalImg = document.getElementById("modal-image");
  modalImg.src = item.image_url;
  modalImg.onerror = () => {
    modalImg.onerror = null;
    modalImg.src = item.fallback_svg_url;
  };

  const bpImg = document.getElementById("modal-blueprint-img");
  bpImg.src = item.blueprint_svg_url || item.fallback_svg_url;

  setText("modal-format-emoji", item.format === "article" ? t.emojis.article : t.emojis.video);
  setText(
    "modal-format-label",
    item.format === "article" ? "THEMED ARTICLE PLACEHOLDER" : "THEMED VIDEO PLACEHOLDER"
  );
  setText("modal-concept-tag", item.concept_tag);
  setText("modal-duration", item.duration_label);
  setText("modal-difficulty", item.difficulty_badge);
  setText("modal-title", item.title);
  setText("modal-hook", item.thematic_hook || item.subtitle);
  setText("modal-content-text", item.placeholder_body || item.summary);
  setText("modal-start-emoji", t.emojis.video);
  setText("modal-complete-emoji", t.emojis.ack_success);

  const list = document.getElementById("modal-takeaways-list");
  list.innerHTML = "";
  for (const pt of item.key_takeaways || []) {
    const li = document.createElement("li");
    li.textContent = pt;
    list.appendChild(li);
  }

  els.itemModal.classList.remove("hidden");
  await triggerBackendFeedback("open_item", item.title);
}

async function triggerBackendFeedback(actionType, targetTitle) {
  if (!state.sessionId) return;
  try {
    const resp = await fetch("/api/session/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: state.sessionId,
        action_type: actionType,
        target_title: targetTitle,
      }),
    });
    const fb = await resp.json();
    showToast(fb.toast_emoji, fb.headline, fb.message);
  } catch {
    // non-fatal
  }
}

function updateInspector() {
  els.inspectorProfileJson.textContent = JSON.stringify(state.profile || {}, null, 2);
  els.inspectorThemeJson.textContent = JSON.stringify(state.theme || {}, null, 2);
}

// ---------------- Event Bindings ----------------
els.chooseTextMode.addEventListener("click", () => startOnboarding("text"));
els.chooseVoiceMode.addEventListener("click", () => startOnboarding("voice"));
els.btnLaunchNow.addEventListener("click", () => runPersonalizationSynthesis());

els.btnSwitchMode.addEventListener("click", () => {
  state.mode = state.mode === "text" ? "voice" : "text";
  updateModeUI();
});

els.btnBackMode.addEventListener("click", () => {
  state.voice.stopListening();
  state.voice.stopSpeaking();
  els.conversationView.classList.add("hidden");
  els.modeSelectView.classList.remove("hidden");
});

els.btnMicToggle.addEventListener("click", () => {
  state.voice.startListening({
    onStatus: (msg, active) => {
      els.voiceStatusText.textContent = msg;
      els.btnMicToggle.classList.toggle("listening", active);
    },
    onResult: (transcript) => {
      sendChatMessage(transcript);
    },
    onError: (errMsg) => {
      els.voiceStatusText.textContent = errMsg;
      els.btnMicToggle.classList.remove("listening");
    },
  });
});

els.chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendChatMessage(els.chatInput.value);
});

els.btnRecalibrate.addEventListener("click", () => {
  state.voice.stopListening();
  state.voice.stopSpeaking();
  els.synthesizingView.classList.add("hidden");
  els.conversationView.classList.add("hidden");
  els.modeSelectView.classList.remove("hidden");
  els.overlay.classList.remove("hidden");
});

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.activeFilter = btn.dataset.filter;
    renderShelves();
  });
});

els.searchInput.addEventListener("input", (e) => {
  state.searchQuery = e.target.value;
  renderShelves();
});

els.btnModalClose.addEventListener("click", () => els.itemModal.classList.add("hidden"));
els.itemModal.addEventListener("click", (e) => {
  if (e.target === els.itemModal) els.itemModal.classList.add("hidden");
});

els.btnModalStart.addEventListener("click", () => {
  if (!state.activeItem || !state.theme) return;
  showToast(
    state.theme.emojis.ack_ok,
    state.theme.microcopy.ack_ok,
    `${state.theme.microcopy.action_deploy_msg} [${state.activeItem.duration_label}]`
  );
});

els.btnModalComplete.addEventListener("click", async () => {
  if (!state.activeItem) return;
  state.completedIds.add(state.activeItem.id);
  renderShelves();
  els.itemModal.classList.add("hidden");
  await triggerBackendFeedback("complete_item", state.activeItem.title);
});

els.btnInspector.addEventListener("click", () => {
  updateInspector();
  els.inspectorDrawer.classList.toggle("hidden");
});

els.btnCloseInspector.addEventListener("click", () => {
  els.inspectorDrawer.classList.add("hidden");
});
