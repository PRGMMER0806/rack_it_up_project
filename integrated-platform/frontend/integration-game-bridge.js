(() => {
  const params = new URLSearchParams(window.location.search);
  if (params.get("integration") !== "1") return;

  const topic = params.get("topic") || "Learning topic";
  const saveTopic = params.get("save_topic") || topic;
  const learner = params.get("learner_id") || "learner";
  const missionIndex = Number.parseInt(params.get("mission_index") || "0", 10);
  const namespace = `vidhatri-rpg-v1:${encodeURIComponent(learner)}:${encodeURIComponent(saveTopic.toLowerCase())}:`;
  const nativeStorage = window.localStorage;
  const storage = {
    get length() {
      let count = 0;
      for (let i = 0; i < nativeStorage.length; i += 1) if (nativeStorage.key(i)?.startsWith(namespace)) count += 1;
      return count;
    },
    key(index) {
      const keys = [];
      for (let i = 0; i < nativeStorage.length; i += 1) {
        const key = nativeStorage.key(i);
        if (key?.startsWith(namespace)) keys.push(key.slice(namespace.length));
      }
      return keys[index] ?? null;
    },
    getItem(key) {
      if (key === "realmweaver-active-topic") return topic;
      const value = nativeStorage.getItem(namespace + key);
      if (key.startsWith("realmweaver-topic-campaign-v2::")) {
        try {
          const save = JSON.parse(nativeStorage.getItem(namespace + `realmweaver-topic-campaign-v2::${saveTopic.toLowerCase()}`) || value || "{}");
          return JSON.stringify({ ...save, completed: Number.isInteger(missionIndex) ? Math.max(0, Math.min(7, missionIndex)) : Number(save.completed) || 0 });
        } catch { return value; }
      }
      return value;
    },
    setItem(key, value) {
      if (key === "realmweaver-active-topic") return;
      if (key.startsWith("realmweaver-topic-campaign-v2::")) {
        try {
          const baseKey = namespace + `realmweaver-topic-campaign-v2::${saveTopic.toLowerCase()}`;
          const previous = JSON.parse(nativeStorage.getItem(baseKey) || "{}");
          const next = JSON.parse(String(value));
          next.completed = Math.max(Number(previous.completed) || 0, Number(next.completed) || 0);
          next.xp = Math.max(Number(previous.xp) || 0, Number(next.xp) || 0);
          const abilities = new Set([...(previous.abilities || []), ...(next.abilities || [])]);
          next.abilities = [...abilities];
          nativeStorage.setItem(baseKey, JSON.stringify(next));
          return;
        } catch { /* Preserve the original game value when it cannot be merged. */ }
      }
      nativeStorage.setItem(namespace + key, String(value));
    },
    removeItem(key) { nativeStorage.removeItem(namespace + key); },
    clear() {
      const keys = [];
      for (let i = 0; i < nativeStorage.length; i += 1) {
        const key = nativeStorage.key(i);
        if (key?.startsWith(namespace)) keys.push(key);
      }
      keys.forEach((key) => nativeStorage.removeItem(key));
    },
  };
  Object.defineProperty(window, "localStorage", { configurable: true, value: storage });
  window.VidyaGameIntegration = {
    missionIndex: Number.isInteger(missionIndex) ? Math.max(0, Math.min(7, missionIndex)) : 0,
  };
  if (!storage.getItem("realmweaver-active-topic")) storage.setItem("realmweaver-active-topic", topic);

  document.addEventListener("DOMContentLoaded", () => {
    const topicInput = document.getElementById("topicInput");
    const topicForm = document.getElementById("topicForm");
    if (topicInput) {
      topicInput.value = topic;
      topicInput.readOnly = true;
      topicInput.setAttribute("aria-label", "Mission topic");
    }
    if (topicForm) topicForm.addEventListener("submit", (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    const integrationStyle = document.createElement("style");
    integrationStyle.textContent = `
      .topbar, .campaign-panel, #resetButton, .mission-map, .ability-card, .game-bottom { display:none !important; }
      .layout { display:block !important; padding:clamp(12px,2vw,26px) !important; }
      .game-column { width:100% !important; max-width:none !important; }
      .mission-heading { margin-top:0 !important; }
    `;
    document.head.appendChild(integrationStyle);
    const resultOverlay = document.getElementById("resultOverlay");
    let completionSent = false;
    if (resultOverlay) {
      new MutationObserver(() => {
        if (completionSent || resultOverlay.classList.contains("hidden")) return;
        completionSent = true;
        window.parent.postMessage({ type: "vidya-mission-complete", missionIndex: window.VidyaGameIntegration.missionIndex }, location.origin);
      }).observe(resultOverlay, { attributes: true, attributeFilter: ["class"] });
    }
    if (params.get("autostart") === "1") window.setTimeout(() => document.getElementById("startButton")?.click(), 0);
  }, { once: true });
})();
