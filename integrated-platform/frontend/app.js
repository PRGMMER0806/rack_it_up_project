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
  moduleFlow: null,
  guidedSession: null,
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
  missionMode: document.getElementById("mission-mode"),
  missionTitle: document.getElementById("mission-mode-title"),
  missionFrame: document.getElementById("mission-game-frame"),
  exitMission: document.getElementById("btn-exit-mission"),
};

function moduleFlowKey(plan) {
  const learner = plan.learner_id || integrationLearnerId();
  const topic = plan.topic_id || plan.topic?.id || plan.topic?.title || state.profile.target_subject || "learning-topic";
  return `vidhatri-module-flow-v2:${learner}:${String(topic).toLowerCase()}`;
}

function readModuleFlow(plan) {
  const key = moduleFlowKey(plan);
  let flow;
  try { flow = JSON.parse(localStorage.getItem(key) || "null"); } catch { flow = null; }
  const count = Math.min(8, plan.modules.length);
  const completed = Math.max(0, Math.min(count, Number(flow?.completedModules) || 0));
  const completedModuleIndexes = Array.isArray(flow?.completedModuleIndexes)
    ? flow.completedModuleIndexes.filter((index) => Number.isInteger(index) && index >= 0 && index < count)
    : Array.from({ length: completed }, (_, index) => index);
  return { key, completedModules: completed, completedModuleIndexes, pendingModuleIndex: Number.isInteger(flow?.pendingModuleIndex) ? flow.pendingModuleIndex : null, pendingStageIndex: Number.isInteger(flow?.pendingStageIndex) ? flow.pendingStageIndex : 0 };
}

function saveModuleFlow() {
  if (!state.moduleFlow) return;
  localStorage.setItem(state.moduleFlow.key, JSON.stringify({
    completedModules: state.moduleFlow.completedModules,
    completedModuleIndexes: state.moduleFlow.completedModuleIndexes,
    pendingModuleIndex: state.moduleFlow.pendingModuleIndex,
    pendingStageIndex: state.moduleFlow.pendingStageIndex || 0,
  }));
}

const resourceSteps = [
  { id: "lecture", title: "Lecture videos", categories: ["lecture_playlists", "extra_informative_videos"] },
  { id: "shorts", title: "Short videos", categories: ["shorts"] },
  { id: "articles", title: "Articles", categories: ["articles"] },
  { id: "blogs", title: "Blogs", categories: ["blogs"] },
  { id: "papers", title: "Research papers", categories: ["research_papers"] },
];
const testOrder = ["understanding", "analysis", "design", "research", "memorization"];
const activityNames = { understanding: "Understanding test", analysis: "Analysis test", design: "Design test", research: "Research test", memorization: "Recall test" };
let guidedTimer = null;
let guidedClock = null;
let youtubeApiPromise = null;

function moduleReadingText(module) {
  if (module.learning_context?.trim()) return module.learning_context.trim();
  const concepts = (module.concept_ids || []).map((id) => state.learningPlan?.sequence?.find((item) => item.id === id)).filter(Boolean);
  return concepts.map((item) => `${item.title}\n${item.summary || ""}`).join("\n\n") || module.description || "Read the module source and key ideas before continuing.";
}

function buildGuidedStages(module) {
  const shelves = module.resources?.shelves || [];
  const resources = resourceSteps.map((step) => {
    const items = step.categories.flatMap((category) => (shelves.find((shelf) => shelf.category === category)?.items || [])
      .filter((item) => safeResourceUrl(item.embed_url || item.url) !== "#")
      .map((item) => ({ ...item, resourceCategory: category })));
    return { kind: "resources", id: step.id, title: step.title, items };
  });
  const levels = new Set(module.activity_levels || []);
  const tests = testOrder.filter((level) => levels.has(level)).map((level) => ({
    kind: "test", activityType: level, title: activityNames[level], detail: `Complete the ${activityNames[level].toLowerCase()} for ${module.title}. Your evaluated response records learning evidence before the next step.`
  }));
  if (!tests.length) tests.push({ kind: "test", activityType: "understanding", title: activityNames.understanding, detail: `Complete the understanding test for ${module.title}.` });
  return [...resources, ...tests, { kind: "mission", title: "Mission gameplay", detail: "Complete this module’s Aetheria mission to finish the module." }];
}

function clearGuidedMedia() {
  clearTimeout(guidedTimer);
  clearInterval(guidedClock);
  guidedTimer = null;
  guidedClock = null;
  const frame = document.getElementById("guided-stage-frame");
  frame.src = "about:blank";
  frame.classList.add("hidden");
  const player = state.guidedSession?.player;
  if (player?.destroy) { try { player.destroy(); } catch {} }
  if (state.guidedSession) state.guidedSession.player = null;
  document.getElementById("guided-stage-player").replaceChildren();
  document.getElementById("guided-stage-player").classList.add("hidden");
  document.getElementById("guided-stage-empty").classList.add("hidden");
  document.getElementById("guided-resource-list").classList.add("hidden");
  document.getElementById("guided-resource-list").replaceChildren();
  document.getElementById("guided-resource-complete").classList.add("hidden");
  document.getElementById("guided-empty-continue").classList.add("hidden");
  document.getElementById("guided-return-modules").classList.add("hidden");
  document.getElementById("guided-stage-status").textContent = "";
}

function durationSeconds(item, fallback) {
  if (Number(item?.duration_seconds) > 0) return Math.min(7200, Number(item.duration_seconds));
  const label = String(item?.duration || "");
  const clock = label.match(/^(\d{1,2}:)?\d{1,2}:\d{2}$/);
  if (clock) {
    const parts = label.split(":").map(Number);
    return Math.min(7200, parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1]);
  }
  const minutes = label.match(/(\d+)\s*(?:min|minute)/i);
  return minutes ? Math.min(7200, Number(minutes[1]) * 60) : fallback;
}

function showGuidedTimer(seconds, label, done) {
  const endAt = Date.now() + seconds * 1000;
  const timerNode = document.getElementById("guided-stage-timer");
  const tick = () => {
    const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    timerNode.textContent = `${label} · continues in ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
    if (!remaining) { clearInterval(guidedClock); guidedClock = null; done(); }
  };
  tick();
  guidedClock = setInterval(tick, 1000);
}

function youtubeIds(resource) {
  for (const candidate of [resource?.embed_url, resource?.url]) {
    try {
      const url = new URL(candidate);
      const host = url.hostname.toLowerCase();
      if (!(host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com"))) continue;
      const playlistId = url.searchParams.get("list") || (url.pathname.includes("videoseries") ? url.searchParams.get("list") : "");
      const videoId = url.searchParams.get("v") || url.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] || (host === "youtu.be" ? url.pathname.slice(1) : "");
      if (playlistId || videoId) return { playlistId, videoId };
    } catch {}
  }
  return null;
}

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(true);
  if (youtubeApiPromise) return youtubeApiPromise;
  youtubeApiPromise = new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    let settled = false;
    const finish = (available) => { if (!settled) { settled = true; resolve(available); } };
    window.onYouTubeIframeAPIReady = () => { previous?.(); finish(true); };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => finish(false);
    document.head.appendChild(script);
    setTimeout(() => finish(Boolean(window.YT?.Player)), 7000);
  });
  return youtubeApiPromise;
}

async function playGuidedVideo(stage, onEnded) {
  const item = stage.resource?.item;
  const session = state.guidedSession;
  const stageIndex = session?.stageIndex;
  const ids = youtubeIds(item);
  if (ids) {
    const hasApi = await loadYouTubeApi();
    if (state.guidedSession !== session || session?.stageIndex !== stageIndex) return;
    if (!hasApi) {
      const frame = document.getElementById("guided-stage-frame");
      const url = getResourceViewerUrl(item, stage.resource.category);
      if (url !== "#") { frame.src = url; frame.classList.remove("hidden"); }
      showGuidedTimer(durationSeconds(item, stage.kind === "short" ? 45 : 300), "Playing lesson", onEnded);
      return;
    }
    const host = document.getElementById("guided-stage-player");
    host.classList.remove("hidden");
    const vars = { autoplay: 1, mute: 1, controls: 1, playsinline: 1, rel: 0, origin: location.origin };
    if (ids.playlistId) { vars.listType = "playlist"; vars.list = ids.playlistId; }
    const player = new window.YT.Player(host, {
      width: "100%", height: "100%", videoId: ids.videoId || undefined, playerVars: vars,
      events: {
        onReady: (event) => event.target.playVideo(),
        onStateChange: (event) => {
          if (event.data !== window.YT.PlayerState.ENDED) return;
          const playlist = event.target.getPlaylist?.() || [];
          const index = event.target.getPlaylistIndex?.() ?? -1;
          if (!playlist.length || index >= playlist.length - 1) onEnded();
        },
        onError: () => { if (state.guidedSession) setTimeout(onEnded, 12000); },
      },
    });
    state.guidedSession.player = player;
    return;
  }
  const frame = document.getElementById("guided-stage-frame");
  const url = getResourceViewerUrl(item, stage.resource.category);
  if (url !== "#") { frame.src = url; frame.classList.remove("hidden"); }
  else document.getElementById("guided-stage-empty").textContent = stage.detail;
  showGuidedTimer(durationSeconds(item, stage.kind === "short" ? 45 : 300), "Playing lesson", onEnded);
}

function paintGuidedProgress(session) {
  const list = document.getElementById("guided-stage-list");
  list.innerHTML = session.stages.map((stage, index) => `<li class="${index < session.stageIndex ? "done" : index === session.stageIndex ? "active" : ""}" data-step="${index < session.stageIndex ? "✓" : String(index + 1)}">${escapeHtml(stage.title)}</li>`).join("");
  document.getElementById("guided-stage-count").textContent = `STEP ${session.stageIndex + 1} / ${session.stages.length}`;
  document.getElementById("guided-progress-fill").style.width = `${session.stageIndex / session.stages.length * 100}%`;
}

function selectGuidedResource(session, item) {
  if (state.guidedSession !== session) return;
  document.getElementById("guided-stage-player-shell").classList.remove("hidden");
  const stage = session.stages[session.stageIndex];
  if (session.player?.destroy) { try { session.player.destroy(); } catch {} }
  session.player = null;
  const frame = document.getElementById("guided-stage-frame");
  frame.src = "about:blank";
  frame.classList.add("hidden");
  const player = document.getElementById("guided-stage-player");
  player.replaceChildren();
  player.classList.add("hidden");
  document.getElementById("guided-reader").classList.add("hidden");
  session.selectedResource = item;
  document.querySelectorAll(".guided-resource-option").forEach((button) => button.classList.toggle("selected", Number(button.dataset.resourceIndex) === stage.items.indexOf(item)));
  document.getElementById("guided-stage-heading").textContent = item.title || stage.title;
  document.getElementById("guided-stage-description").textContent = item.summary || item.description || `Study this ${stage.title.toLowerCase()} resource, then mark it complete to continue.`;
  const reader = document.getElementById("guided-reader");
  const isVideo = ["lecture_playlists", "extra_informative_videos", "shorts"].includes(item.resourceCategory);
  const isYouTube = isVideo && Boolean(youtubeIds(item));
  if (isVideo && isYouTube) {
    frame.classList.add("hidden");
    player.classList.remove("hidden");
    const ids = youtubeIds(item);
    loadYouTubeApi().then((available) => {
      if (state.guidedSession !== session || session.selectedResource?.id !== item.id) return;
      if (!available) {
        player.classList.add("hidden");
        frame.src = getResourceViewerUrl(item, item.resourceCategory);
        frame.classList.remove("hidden");
        document.getElementById("guided-resource-complete").classList.remove("hidden");
        document.getElementById("guided-stage-status").textContent = "Watch the selected resource, then confirm completion to continue.";
        return;
      }
      const vars = { autoplay: 1, mute: 1, controls: 1, playsinline: 1, rel: 0, origin: location.origin };
      if (ids.playlistId) { vars.listType = "playlist"; vars.list = ids.playlistId; }
      session.player = new window.YT.Player(player, {
        width: "100%", height: "100%", videoId: ids.videoId || undefined, playerVars: vars,
        events: {
          onReady: (event) => event.target.playVideo(),
          onStateChange: (event) => {
            if (event.data !== window.YT.PlayerState.ENDED) return;
            const playlist = event.target.getPlaylist?.() || [];
            const index = event.target.getPlaylistIndex?.() ?? -1;
            if (playlist.length && index < playlist.length - 1) return;
            document.getElementById("guided-resource-complete").classList.remove("hidden");
            document.getElementById("guided-stage-status").textContent = "Finished watching. Complete this resource to continue.";
          },
          onError: () => {
            document.getElementById("guided-resource-complete").classList.remove("hidden");
            document.getElementById("guided-stage-status").textContent = "The player could not finish this embed. If you studied it, confirm completion to continue.";
          },
        },
      });
    });
  } else {
    player.classList.add("hidden");
    const url = getResourceViewerUrl(item, item.resourceCategory);
    frame.src = url;
    frame.classList.remove("hidden");
    if (!isVideo) {
      const notes = item.summary || item.description || stage.moduleText || "Read the selected source in the embedded viewer, then confirm completion.";
      reader.innerHTML = `<h2>${escapeHtml(item.title || stage.title)}</h2><p class="reader-source">${escapeHtml([item.source, item.author].filter(Boolean).join(" · ") || "Selected learning source")}</p><div>${escapeHtml(notes)}</div>`;
      reader.classList.remove("hidden");
    }
    document.getElementById("guided-resource-complete").classList.remove("hidden");
    document.getElementById("guided-stage-status").textContent = isVideo ? "Watch the selected resource, then confirm completion to continue." : "Read the selected source, then confirm completion to continue.";
  }
}

function showGuidedStage(session) {
  if (state.guidedSession !== session) return;
  document.getElementById("guided-stage-player-shell").classList.remove("hidden");
  clearGuidedMedia();
  if (state.guidedSession !== session) return;
  const stage = session.stages[session.stageIndex];
  const main = document.querySelector(".guided-stage-main");
  const reader = document.getElementById("guided-reader");
  const empty = document.getElementById("guided-stage-empty");
  main.classList.toggle("reading-mode", stage.kind === "resources" && ["articles", "blogs", "papers"].includes(stage.id));
  document.getElementById("guided-module-title").textContent = session.module.title;
  document.getElementById("guided-topic-label").textContent = session.subject;
  document.getElementById("guided-stage-kicker").textContent = stage.title.toUpperCase();
  document.getElementById("guided-stage-heading").textContent = stage.title;
  document.getElementById("guided-stage-description").textContent = stage.detail;
  document.getElementById("guided-stage-timer").textContent = "";
  reader.classList.add("hidden");
  paintGuidedProgress(session);

  if (stage.kind === "resources") {
    const resourceList = document.getElementById("guided-resource-list");
    if (!stage.items.length) {
      empty.textContent = `Resource Management found no ${stage.title.toLowerCase()} for this module. Continue to the next learning step when ready.`;
      empty.classList.remove("hidden");
      document.getElementById("guided-empty-continue").classList.remove("hidden");
      return;
    }
    document.getElementById("guided-stage-player-shell").classList.add("hidden");
    resourceList.innerHTML = stage.items.map((item, index) => `<button class="guided-resource-option" type="button" data-resource-index="${index}" data-resource-id="${escapeHtml(String(item.id ?? index))}"><strong>${escapeHtml(item.title || "Learning resource")}</strong><span>${escapeHtml([item.source, item.duration].filter(Boolean).join(" · ") || item.summary || stage.title)}</span></button>`).join("");
    resourceList.classList.remove("hidden");
    resourceList.querySelectorAll(".guided-resource-option").forEach((button) => button.addEventListener("click", () => selectGuidedResource(session, stage.items[Number(button.dataset.resourceIndex)])));
    document.getElementById("guided-stage-status").textContent = "Choose one resource from this step. It opens here in the app.";
    return;
  }

  if (stage.kind === "test") {
    const params = new URLSearchParams({
      integration: "1", guided: "1", activity_type: stage.activityType,
      topic: session.subject, session_id: state.sessionId || "",
      learner_id: state.learningPlan.learner_id || integrationLearnerId(),
      topic_id: state.learningPlan.topic_id || "", module_id: session.module.id,
      concept_ids: (session.module.concept_ids || []).join(","),
    });
    const frame = document.getElementById("guided-stage-frame");
    frame.title = `${stage.title} for ${session.module.title}`;
    frame.src = `/activities/?${params.toString()}`;
    frame.classList.remove("hidden");
    frame.onload = () => { frame.focus({ preventScroll: true }); frame.contentWindow?.focus({ preventScroll: true }); };
    document.getElementById("guided-stage-status").textContent = "Complete the test. Its evaluated response unlocks the next step.";
    return;
  }

  const frame = document.getElementById("guided-stage-frame");
  const params = new URLSearchParams({ integration: "1", topic: session.subject,
    learner_id: state.learningPlan.learner_id || integrationLearnerId(),
    save_topic: session.subject,
    mission_index: String(Math.min(session.index, 7)), autostart: "1" });
  params.set("topic", `${session.subject}: ${session.module.title}`);
  frame.title = `Aetheria mission for ${session.module.title}`;
  frame.src = `/game/?${params.toString()}`;
  frame.classList.remove("hidden");
  frame.onload = () => { frame.focus({ preventScroll: true }); frame.contentWindow?.focus({ preventScroll: true }); };
  document.getElementById("guided-stage-status").textContent = "Finish the Aetheria mission. Its completion unlocks your next module.";
}

function advanceGuidedStage(session) {
  if (state.guidedSession !== session) return;
  clearGuidedMedia();
  if (session.stageIndex < session.stages.length - 1) {
    session.stageIndex += 1;
    if (state.moduleFlow) state.moduleFlow.pendingStageIndex = session.stageIndex;
    saveModuleFlow();
    showGuidedStage(session);
  }
}

function completeGuidedModule(session) {
  if (state.guidedSession !== session || session.completed) return;
  session.completed = true;
  if (!state.moduleFlow.completedModuleIndexes.includes(session.index)) state.moduleFlow.completedModuleIndexes.push(session.index);
  while (state.moduleFlow.completedModuleIndexes.includes(state.moduleFlow.completedModules)) state.moduleFlow.completedModules += 1;
  state.moduleFlow.pendingModuleIndex = null;
  state.moduleFlow.pendingStageIndex = 0;
  saveModuleFlow();
  clearGuidedMedia();
  document.getElementById("guided-stage-count").textContent = "MODULE COMPLETE";
  document.getElementById("guided-progress-fill").style.width = "100%";
  document.getElementById("guided-stage-kicker").textContent = "WELL DONE";
  document.getElementById("guided-stage-heading").textContent = "Module complete";
  document.getElementById("guided-stage-description").textContent = "You finished the tests and mission for this module. Choose another module when you are ready.";
  document.getElementById("guided-stage-list").innerHTML = session.stages.map((stage) => `<li class="done" data-step="✓">${escapeHtml(stage.title)}</li>`).join("");
  document.getElementById("guided-stage-player-shell").classList.add("hidden");
  document.getElementById("guided-resource-list").classList.add("hidden");
  document.getElementById("guided-return-modules").classList.remove("hidden");
  renderCurrentLearningPath();
}

function startGuidedModule(index, resume = false) {
  const plan = state.learningPlan;
  const module = plan?.modules?.[index];
  if (!module || !state.moduleFlow) return;
  clearGuidedMedia();
  const subject = plan.topic?.title || state.profile.target_subject || "Learning topic";
  const stages = buildGuidedStages(module);
  const resumeStage = resume && state.moduleFlow.pendingModuleIndex === index ? state.moduleFlow.pendingStageIndex : 0;
  const session = { index, module, subject, stageIndex: Math.max(0, Math.min(stages.length - 1, resumeStage)), stages, player: null, completed: false, selectedResource: null };
  state.guidedSession = session;
  state.moduleFlow.pendingModuleIndex = index;
  state.moduleFlow.pendingStageIndex = session.stageIndex;
  saveModuleFlow();
  document.getElementById("guided-session").classList.remove("hidden");
  showGuidedStage(session);
}

function exitGuidedSession() {
  clearGuidedMedia();
  state.guidedSession = null;
  if (state.moduleFlow) state.moduleFlow.pendingModuleIndex = null;
  if (state.moduleFlow) state.moduleFlow.pendingStageIndex = 0;
  saveModuleFlow();
  document.getElementById("guided-session").classList.add("hidden");
  renderCurrentLearningPath();
}

document.getElementById("guided-back").addEventListener("click", exitGuidedSession);
document.getElementById("guided-change-topic").addEventListener("click", () => {
  exitGuidedSession();
  els.btnRecalibrate.click();
});
window.addEventListener("message", (event) => {
  const session = state.guidedSession;
  if (!session || event.origin !== location.origin || event.source !== document.getElementById("guided-stage-frame").contentWindow) return;
  const stage = session.stages[session.stageIndex];
  if (stage.kind === "test" && event.data?.type === "vidya-guided-activity-complete") advanceGuidedStage(session);
  if (stage.kind === "mission" && event.data?.type === "vidya-mission-complete" && Number(event.data.missionIndex) === session.index) completeGuidedModule(session);
});

document.getElementById("guided-resource-complete").addEventListener("click", () => {
  const session = state.guidedSession;
  if (session?.stages[session.stageIndex]?.kind === "resources" && session.selectedResource) advanceGuidedStage(session);
});
document.getElementById("guided-empty-continue").addEventListener("click", () => {
  const session = state.guidedSession;
  if (session?.stages[session.stageIndex]?.kind === "resources" && !session.stages[session.stageIndex].items.length) advanceGuidedStage(session);
});
document.getElementById("guided-return-modules").addEventListener("click", exitGuidedSession);

// Keep keyboard controls responsive when the browser leaves focus on the
// outer learning page instead of the embedded game. Once the mission is open,
// forward gameplay keys into the same-origin game document.
function forwardMissionKey(event, type) {
  if (els.missionMode.classList.contains("hidden") || !els.missionFrame.contentWindow) return;
  if (event.target instanceof HTMLElement && (event.target.matches("input, textarea, select") || event.target.isContentEditable)) return;
  if (["ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
  try {
    const gameWindow = els.missionFrame.contentWindow;
    gameWindow.dispatchEvent(new KeyboardEvent(type, {
      key: event.key,
      code: event.code,
      repeat: event.repeat,
      bubbles: true,
      cancelable: true,
      shiftKey: event.shiftKey,
    }));
    gameWindow.focus({ preventScroll: true });
  } catch (error) {
    console.debug("Could not forward a mission control key", error);
  }
}

window.addEventListener("keydown", (event) => forwardMissionKey(event, "keydown"));
window.addEventListener("keyup", (event) => forwardMissionKey(event, "keyup"));

function exitModuleMission() {
  els.missionFrame.src = "about:blank";
  els.missionMode.classList.add("hidden");
  els.appShell.classList.remove("hidden");
  if (state.moduleFlow) state.moduleFlow.pendingModuleIndex = null;
  saveModuleFlow();
  renderCurrentLearningPath();
}

function renderCurrentLearningPath() {
  if (state.learningPlan && state.theme) renderIntegratedLearningPath(state.learningPlan, state.theme);
}

els.exitMission.addEventListener("click", exitModuleMission);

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
  state.moduleFlow = null;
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
    if (state.learningPlan?.modules?.length) {
      renderIntegratedLearningPath(state.learningPlan, data.theme);
      refreshIntegrationProgress();
    } else {
      renderIntegrationUnavailable(data.integration_status || {});
    }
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
  setText("ui-brand-title", "Vidya Vinodah");
  setText("ui-brand-subtitle", "Learn · Play · Grow");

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

function renderIntegrationUnavailable(status) {
  const trackerDown = status.knowledge_tracker === "unavailable";
  const title = trackerDown ? "Learning path could not load" : "No learning path was returned";
  const message = trackerDown
    ? "The Knowledge Tracker did not return the curriculum. Check that its local Worker is running at 127.0.0.1:8787."
    : "The integration did not return any modules. Check the backend log for the integration status.";
  const detail = status.message
    ? "<details><summary>Technical detail</summary><code>" + escapeHtml(String(status.message)) + "</code></details>"
    : "";
  els.shelvesContainer.innerHTML =
    "<section class='integration-error'><h2>" + escapeHtml(title) + "</h2><p>" +
    escapeHtml(message) + "</p>" + detail + "<button class='integration-retry' type='button'>Retry connection</button></section>";
  els.shelvesContainer.querySelector(".integration-retry")?.addEventListener("click", runPersonalizationSynthesis);
}

function getResourceViewerUrl(item, category) {
  const videoCategories = new Set(["lecture_playlists", "extra_informative_videos", "shorts"]);
  let candidate = item.embed_url || item.url || "";
  if (!item.embed_url && videoCategories.has(category)) {
    try {
      const url = new URL(item.url);
      if (url.hostname.endsWith("youtube.com") && url.pathname.startsWith("/playlist")) {
        const playlistId = url.searchParams.get("list");
        if (playlistId) candidate = "https://www.youtube-nocookie.com/embed/videoseries?list=" + encodeURIComponent(playlistId);
      } else {
        const videoId = url.searchParams.get("v") || url.pathname.split("/").filter(Boolean).pop();
        if (videoId) candidate = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(videoId);
      }
    } catch { /* Keep the provider URL as the fallback. */ }
  }
  return safeResourceUrl(candidate);
}

async function openCuratedResource(item, category) {
  const viewerUrl = getResourceViewerUrl(item, category);
  if (viewerUrl === "#") return;

  const frame = document.getElementById("modal-resource-frame");
  const image = document.getElementById("modal-image");
  const modalCard = els.itemModal.querySelector(".modal-card");
  modalCard.classList.remove("activity-viewer");
  const isVideo = ["lecture_playlists", "extra_informative_videos", "shorts"].includes(category);
  const labels = {
    lecture_playlists: "Lecture playlist",
    extra_informative_videos: "Video",
    shorts: "Short video",
    blogs: "Blog",
    articles: "Article",
    research_papers: "Research paper",
  };

  state.activeItem = null;
  frame.src = viewerUrl;
  frame.title = item.title || "Learning resource";
  frame.classList.remove("hidden");
  image.classList.add("hidden");
  document.getElementById("modal-player-badge").classList.remove("hidden");
  setText("modal-format-emoji", isVideo ? "▶" : "↗");
  setText("modal-format-label", labels[category] || "Learning resource");
  setText("modal-concept-tag", item.author || item.source || "Curated resource");
  setText("modal-duration", item.duration || "Open resource");
  setText("modal-difficulty", typeof item.relevance_score === "number" ? Math.round(item.relevance_score * 100) + "% relevant" : "");
  setText("modal-title", item.title || "Learning resource");
  setText("modal-hook", item.summary || item.relevance_note || "");
  setText("modal-content-text", item.summary || item.relevance_note || "This resource was selected for your module.");
  document.querySelector(".modal-blueprint-wrap")?.classList.add("hidden");
  document.querySelector(".modal-takeaways")?.classList.add("hidden");
  document.querySelector(".modal-actions")?.classList.add("hidden");

  document.getElementById("modal-resource-note").textContent = "This resource is being shown inside the app. If the provider blocks embedding, choose another resource.";
  document.getElementById("modal-resource-note").classList.remove("hidden");
  els.itemModal.classList.remove("hidden");
  await triggerBackendFeedback("open_item", item.title);
}

function openActivityViewer(url, title, activityType) {
  const frame = document.getElementById("modal-resource-frame");
  const modalCard = els.itemModal.querySelector(".modal-card");
  frame.src = url;
  frame.title = `${title} ${activityType} activity`;
  frame.classList.remove("hidden");
  modalCard.classList.add("activity-viewer");
  document.getElementById("modal-image").classList.add("hidden");
  document.getElementById("modal-player-badge").classList.add("hidden");
  document.getElementById("modal-resource-note").textContent = "Practice stays in this app. Close this panel to return to your module.";
  document.getElementById("modal-resource-note").classList.remove("hidden");
  document.querySelector(".modal-blueprint-wrap")?.classList.add("hidden");
  document.querySelector(".modal-takeaways")?.classList.add("hidden");
  document.querySelector(".modal-actions")?.classList.add("hidden");
  document.getElementById("modal-concept-tag").textContent = "MODULE ACTIVITY";
  document.getElementById("modal-duration").textContent = activityType;
  document.getElementById("modal-difficulty").textContent = "Practice";
  setText("modal-title", title);
  setText("modal-hook", `Complete this ${activityType} activity and return to your learning path.`);
  setText("modal-content-text", "");
  state.activeItem = null;
  els.itemModal.classList.remove("hidden");
}

function renderIntegratedLearningPath(plan, theme) {
  plan.modules = (plan.modules || []).slice(0, 8);
  const nextFlowKey = moduleFlowKey(plan);
  if (!state.moduleFlow || state.moduleFlow.key !== nextFlowKey) state.moduleFlow = readModuleFlow(plan);
  const subject = plan.topic?.title || state.profile.target_subject || "Your learning path";
  els.appShell.classList.add("guided-curriculum");
  setText("ui-nav-recalibrate", "Change topic");
  setText("ui-hero-title", subject);
  setText("ui-hero-hook", `${plan.modules.length} modules · Choose one to begin its guided learning sequence`);
  els.btnHeroPrimary.onclick = () => document.querySelector(".integrated-module")?.scrollIntoView({ behavior: "smooth" });
  els.btnHeroSecondary.onclick = () => document.querySelector(".integrated-module")?.scrollIntoView({ behavior: "smooth" });
  els.btnHeroPrimary.classList.add("hidden");
  els.btnHeroSecondary.classList.add("hidden");
  els.shelvesContainer.innerHTML = `
    <section class="integrated-plan-intro">
      <div class="shelf-header"><span class="shelf-emoji">${escapeHtml(theme.emojis.video)}</span><h2 class="shelf-title">All modules</h2></div>
      <p>${escapeHtml(plan.goal || "A sequenced path based on your background and study goal.")}</p>
      <div class="integration-status">Each module runs video → reading → short video → activity → randomized game.</div>
    </section>
    <div class="integrated-module-list"></div>`;
  const list = els.shelvesContainer.querySelector(".integrated-module-list");
  for (const [index, module] of plan.modules.entries()) {
    const node = document.createElement("article");
    const done = state.moduleFlow.completedModuleIndexes.includes(index);
    node.className = `integrated-module${done ? " completed" : ""}`;
    const artwork = new URLSearchParams({ title: module.title, interest: state.profile.interest_domain || "Learning",
      subject, motif: theme.visuals?.visual_motif || "generic", fmt: "module", kind: "card" });
    const moduleScores = (module.concept_ids || []).map((id) => state.knowledgeProgress[id]?.masteryEstimate || 0);
    const averageMastery = moduleScores.length ? Math.round(moduleScores.reduce((a, b) => a + b, 0) / moduleScores.length) : 0;
    node.innerHTML = `
      <img class="module-banner" src="/api/art?${escapeHtml(artwork.toString())}" alt="${escapeHtml(`${module.title} learning artwork`)}" loading="lazy">
      <div class="module-heading"><div><span class="module-index">MODULE ${String(index + 1).padStart(2, "0")}</span><h3>${escapeHtml(module.title)}</h3></div><span class="module-count">${(module.concept_ids || []).length} concept${(module.concept_ids || []).length === 1 ? "" : "s"}</span></div>
      <p class="module-description">${escapeHtml(module.description)}</p>
      <div class="module-concepts">${(module.concept_ids || []).map((id) => { const concept = plan.sequence.find((item) => item.id === id); return `<span>${escapeHtml(concept?.title || id)}</span>`; }).join("")}</div>
      <div class="module-mastery"><span>Knowledge Tracker mastery</span><strong>${averageMastery}%</strong><div><i style="width:${averageMastery}%"></i></div></div>
      <div class="module-mission-action"><button class="module-open${done ? " completed" : ""}" type="button" ${done ? "disabled" : ""}>${done ? "Module complete ✓" : "Open module →"}</button></div>`;
    if (!done) node.querySelector(".module-open").addEventListener("click", () => startGuidedModule(index));
    list.appendChild(node);
  }
  const pendingIndex = state.moduleFlow.pendingModuleIndex;
  if (!state.guidedSession && Number.isInteger(pendingIndex) && plan.modules[pendingIndex]) {
    setTimeout(() => {
      if (!state.guidedSession && state.moduleFlow?.pendingModuleIndex === pendingIndex) startGuidedModule(pendingIndex, true);
    }, 0);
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
  const frame = document.getElementById("modal-resource-frame");
  els.itemModal.querySelector(".modal-card")?.classList.remove("activity-viewer");
  frame.src = "";
  frame.classList.add("hidden");
  document.getElementById("modal-resource-note").classList.add("hidden");
  document.querySelector(".modal-blueprint-wrap")?.classList.remove("hidden");
  document.querySelector(".modal-takeaways")?.classList.remove("hidden");
  document.querySelector(".modal-actions")?.classList.remove("hidden");
  document.getElementById("modal-image").classList.remove("hidden");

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
    item.format === "article" ? "GENERATED ARTICLE PREVIEW" : "GENERATED LESSON PREVIEW"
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

function closeItemModal() {
  els.itemModal.classList.add("hidden");
  els.itemModal.querySelector(".modal-card")?.classList.remove("activity-viewer");
  const frame = document.getElementById("modal-resource-frame");
  frame.src = "";
  frame.classList.add("hidden");
}

els.btnModalClose.addEventListener("click", closeItemModal);
els.itemModal.addEventListener("click", (e) => {
  if (e.target === els.itemModal) closeItemModal();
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
