(() => {
  const file = "Dean Martin - Let It Snow, Let It Snow, Let It Snow (minus).mp3";
  const audio = new Audio("./" + encodeURIComponent(file));
  audio.loop = true;
  audio.preload = "metadata";
  audio.volume = 0.45;
  const key = "wishme-music-v1";
  let enabled = true, position = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "{}");
    enabled = saved.enabled !== false;
    position = Number.isFinite(saved.position) && saved.position >= 0 ? saved.position : 0;
  } catch (_) {}
  const button = document.createElement("button");
  button.type = "button";
  button.className = "music-control";
  document.body.append(button);

  function save() {
    try {
      const time = Number.isFinite(audio.currentTime) && audio.readyState > 0
        ? audio.currentTime : position;
      localStorage.setItem(key, JSON.stringify({enabled, position: time}));
    } catch (_) {}
  }
  function render() {
    const playing = !audio.paused;
    button.textContent = playing ? "♫ Музыка включена" : "♪ Включить музыку";
    button.setAttribute("aria-pressed", String(playing));
    button.title = playing ? "Выключить музыку" : "Включить музыку";
  }
  function play() {
    const promise = audio.play();
    if (promise) promise.catch(render);
  }
  audio.addEventListener("loadedmetadata", () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0)
      audio.currentTime = position % audio.duration;
  }, {once:true});
  audio.addEventListener("play", render);
  audio.addEventListener("pause", render);
  audio.addEventListener("error", () => {
    button.textContent = "Музыка недоступна";
    button.disabled = true;
  });
  button.addEventListener("click", () => {
    if (audio.paused) {
      enabled = true;
      play();
    } else {
      enabled = false;
      audio.pause();
    }
    save();
    render();
  });
  function onInteraction(event) {
    if (!enabled || !audio.paused || button.contains(event.target)) return;
    play();
  }
  document.addEventListener("pointerdown", onInteraction);
  document.addEventListener("keydown", onInteraction);
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  render();
  if (enabled) play();
})();
