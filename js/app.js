(() => {
  const tracks = Array.isArray(window.ROOTS_TRACKS) ? window.ROOTS_TRACKS : [];
  const config = window.ROOTS_CONFIG || { socials: [], contactEmail: "" };

  const audio = document.getElementById("audio");
  const trackList = document.getElementById("track-list");
  const npArt = document.getElementById("np-art");
  const npTitle = document.getElementById("np-title");
  const npArtist = document.getElementById("np-artist");
  const timeCurrent = document.getElementById("time-current");
  const timeTotal = document.getElementById("time-total");
  const seek = document.getElementById("seek");
  const volume = document.getElementById("volume");
  const btnPlay = document.getElementById("btn-play");
  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnShuffle = document.getElementById("btn-shuffle");
  const btnRepeat = document.getElementById("btn-repeat");
  const btnMute = document.getElementById("btn-mute");
  const iconPlay = document.getElementById("icon-play");
  const iconPause = document.getElementById("icon-pause");
  const contactForm = document.getElementById("contact-form");
  const socialLinks = document.getElementById("social-links");
  const waveform = document.getElementById("logo-waveform");
  const waveformContext = waveform ? waveform.getContext("2d") : null;

  let audioContext = null;
  let analyser = null;
  let waveformFrame = null;

  let index = 0;
  let shuffle = false;
  let repeat = false;
  let seeking = false;

  const socialIcons = {
    instagram: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7zm5 3.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 0 1 12 7.5zm0 2A2.5 2.5 0 1 0 14.5 12 2.5 2.5 0 0 0 12 9.5zM17.5 6.75a1 1 0 1 1-1 1 1 1 0 0 1 1-1z"/></svg>`,
    soundcloud: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M17.5 10a3.5 3.5 0 0 1 0 7H7.2A4.2 4.2 0 0 1 7.05 8.6 5.4 5.4 0 0 1 17.4 9.1 3.48 3.48 0 0 1 17.5 10zM3 11v6h1.2V11zm2.2-1.5v7.5h1.2V9.5zm2.2.8v6.7h1.2v-6.7z"/></svg>`,
    spotify: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4.6 14.4a.75.75 0 0 1-1.03.25c-2.82-1.73-6.38-2.12-10.56-1.16a.75.75 0 1 1-.33-1.46c4.55-1.04 8.5-.59 11.67 1.35a.75.75 0 0 1 .25 1.02zm1.23-2.74a.9.9 0 0 1-1.24.3c-3.23-1.98-8.15-2.56-11.97-1.4a.9.9 0 1 1-.52-1.72c4.3-1.3 9.7-.66 13.43 1.62a.9.9 0 0 1 .3 1.2zm.1-2.86c-3.87-2.3-10.26-2.51-13.96-1.39a1.05 1.05 0 1 1-.61-2c4.25-1.3 11.3-1.05 15.78 1.6a1.05 1.05 0 1 1-1.21 1.79z"/></svg>`,
    youtube: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M23 12.2s0-3.1-.4-4.5a2.9 2.9 0 0 0-2-2C18.9 5.3 12 5.3 12 5.3s-6.9 0-8.6.4a2.9 2.9 0 0 0-2 2C1 9.1 1 12.2 1 12.2s0 3.1.4 4.5a2.9 2.9 0 0 0 2 2c1.7.4 8.6.4 8.6.4s6.9 0 8.6-.4a2.9 2.9 0 0 0 2-2c.4-1.4.4-4.5.4-4.5zM9.8 15.5v-6.6l5.8 3.3z"/></svg>`,
  };


  function setupWaveform() {
    if (!waveform || !waveformContext || analyser) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      audioContext = new AudioContextClass();
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      const source = audioContext.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(audioContext.destination);
    } catch (error) {
      analyser = null;
    }
  }

  function drawWaveform() {
    if (!waveform || !waveformContext) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(waveform.clientWidth * dpr));
    const height = Math.max(1, Math.floor(waveform.clientHeight * dpr));
    if (waveform.width !== width || waveform.height !== height) {
      waveform.width = width;
      waveform.height = height;
    }
    const ctx = waveformContext;
    ctx.clearRect(0, 0, width, height);
    const bars = Math.max(72, Math.floor(waveform.clientWidth / 4));
    const gap = Math.max(1.5 * dpr, width / (bars * 5));
    const barWidth = Math.max(1, (width - gap * (bars - 1)) / bars);
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    if (data) analyser.getByteFrequencyData(data);
    const mid = height / 2;
    const maxBar = height * 0.46;
    const time = performance.now() * 0.001;
    for (let i = 0; i < bars; i++) {
      const position = i / Math.max(1, bars - 1);
      const envelope = 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * position), 0.72);
      const organic = 0.22
        + Math.abs(Math.sin(i * 1.71)) * 0.34
        + Math.abs(Math.sin(i * 0.43 + 1.2)) * 0.24
        + Math.abs(Math.sin(i * 0.13 + 2.1)) * 0.12;
      const sample = data ? data[Math.floor(i * data.length / bars)] / 255 : 0;
      const pulse = analyser ? sample * 0.48 : 0.025 * Math.sin(time * 1.4 + i * 0.22);
      const amplitude = Math.min(1, (organic + pulse) * envelope);
      const barHeight = Math.max(2 * dpr, amplitude * maxBar);
      const x = i * (barWidth + gap);
      const y = mid - barHeight;
      const radius = Math.min(barWidth / 2, 3 * dpr);
      ctx.fillStyle = "#fdb515";
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, barWidth, barHeight * 2, radius);
      } else {
        ctx.rect(x, y, barWidth, barHeight * 2);
      }
      ctx.fill();
    }
    waveformFrame = window.requestAnimationFrame(drawWaveform);
  }

  function startWaveform() {
    setupWaveform();
    if (audioContext && audioContext.state === "suspended") audioContext.resume();
    if (waveformFrame === null) drawWaveform();
  }

  function stopWaveform() {
    if (waveformFrame !== null) {
      window.cancelAnimationFrame(waveformFrame);
      waveformFrame = null;
    }
    if (waveform && waveformContext) {
      waveformContext.clearRect(0, 0, waveform.width, waveform.height);
    }
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function renderTracks() {
    trackList.innerHTML = tracks
      .map((track, i) => {
        return `
          <div
            class="track-row${i === index ? " is-active" : ""}"
            role="row"
            tabindex="0"
            data-index="${i}"
            aria-label="${track.title} by ${track.artist}"
          >
            <div class="col-play play-cell" role="cell">
              <button type="button" class="row-play" data-play-index="${i}" aria-label="Play ${track.title}">
                <img class="row-art" src="${track.art}" alt="" loading="lazy" />
                <span class="row-play-icon" aria-hidden="true">
                  <svg class="i-play" viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>
                  <svg class="i-pause" viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>
                </span>
              </button>
            </div>
            <div class="col-title" role="cell">
              <div class="track-title">${track.title}</div>
              <div class="track-artist">${track.artist}</div>
            </div>
            <div class="col-duration" role="cell">${track.duration}</div>
            <div class="col-bpm" role="cell">${track.bpm}</div>
            <div class="col-key" role="cell">${track.key}</div>
          </div>
        `;
      })
      .join("");
  }

  function renderSocials() {
    socialLinks.innerHTML = (config.socials || [])
      .map((item) => {
        const icon = socialIcons[item.icon] || socialIcons.instagram;
        return `
          <li>
            <a href="${item.href}" target="_blank" rel="noopener noreferrer" aria-label="${item.label}" title="${item.label}">
              <span class="social-icon">${icon}</span>
            </a>
          </li>
        `;
      })
      .join("");
  }

  function setPlayingUI(isPlaying) {
    iconPlay.classList.toggle("hidden", isPlaying);
    iconPause.classList.toggle("hidden", !isPlaying);
    btnPlay.setAttribute("aria-label", isPlaying ? "Pause" : "Play");
    document.querySelectorAll(".track-row").forEach((row) => {
      row.classList.toggle("is-playing", isPlaying && Number(row.dataset.index) === index);
    });
  }

  function updateNowPlaying() {
    const track = tracks[index];
    if (!track) return;
    npArt.src = track.art;
    npArt.alt = `${track.title} cover art`;
    npTitle.textContent = track.title;
    npArtist.textContent = track.artist;
    document.querySelectorAll(".track-row").forEach((row) => {
      row.classList.toggle("is-active", Number(row.dataset.index) === index);
    });
  }

  function loadTrack(i, { autoplay = false } = {}) {
    if (!tracks.length) return;
    index = ((i % tracks.length) + tracks.length) % tracks.length;
    const track = tracks[index];
    audio.src = track.src;
    updateNowPlaying();
    timeCurrent.textContent = "0:00";
    seek.value = 0;
    seek.style.setProperty("--progress", "0%");
    if (autoplay) {
      audio.play().then(() => setPlayingUI(true)).catch(() => setPlayingUI(false));
    } else {
      setPlayingUI(false);
    }
  }

  function nextIndex() {
    if (shuffle && tracks.length > 1) {
      let next = index;
      while (next === index) next = Math.floor(Math.random() * tracks.length);
      return next;
    }
    return index + 1;
  }

  function playPause() {
    if (!audio.src) loadTrack(index);
    if (audio.paused) {
      audio.play().then(() => setPlayingUI(true)).catch(() => setPlayingUI(false));
    } else {
      audio.pause();
      setPlayingUI(false);
    }
  }

  trackList.addEventListener("click", (event) => {
    const playBtn = event.target.closest("[data-play-index]");
    const row = event.target.closest(".track-row");
    if (playBtn) {
      const i = Number(playBtn.dataset.playIndex);
      if (i === index && !audio.paused) {
        audio.pause();
        setPlayingUI(false);
      } else {
        loadTrack(i, { autoplay: true });
      }
      return;
    }
    if (row) {
      loadTrack(Number(row.dataset.index), { autoplay: true });
    }
  });

  trackList.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const row = event.target.closest(".track-row");
    if (!row) return;
    event.preventDefault();
    loadTrack(Number(row.dataset.index), { autoplay: true });
  });

  btnPlay.addEventListener("click", playPause);
  btnPrev.addEventListener("click", () => {
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    loadTrack(index - 1, { autoplay: true });
  });
  btnNext.addEventListener("click", () => loadTrack(nextIndex(), { autoplay: true }));

  btnShuffle.addEventListener("click", () => {
    shuffle = !shuffle;
    btnShuffle.classList.toggle("is-on", shuffle);
    btnShuffle.setAttribute("aria-pressed", String(shuffle));
  });

  btnRepeat.addEventListener("click", () => {
    repeat = !repeat;
    audio.loop = repeat;
    btnRepeat.classList.toggle("is-on", repeat);
    btnRepeat.setAttribute("aria-pressed", String(repeat));
  });

  btnMute.addEventListener("click", () => {
    audio.muted = !audio.muted;
    btnMute.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
  });

  volume.addEventListener("input", () => {
    audio.volume = Number(volume.value);
    audio.muted = audio.volume === 0;
  });

  seek.addEventListener("pointerdown", () => {
    seeking = true;
  });
  seek.addEventListener("pointerup", () => {
    seeking = false;
    if (audio.duration) {
      audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
    }
  });
  seek.addEventListener("change", () => {
    if (audio.duration) {
      audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
    }
  });

  audio.addEventListener("timeupdate", () => {
    if (!audio.duration || seeking) return;
    seek.value = String(Math.round((audio.currentTime / audio.duration) * 1000));
    seek.style.setProperty("--progress", `${(audio.currentTime / audio.duration) * 100}%`);
    timeCurrent.textContent = formatTime(audio.currentTime);
  });

  audio.addEventListener("loadedmetadata", () => {
    timeTotal.textContent = formatTime(audio.duration);
  });

  audio.addEventListener("play", () => {
    setPlayingUI(true);
    startWaveform();
  });
  audio.addEventListener("pause", () => {
    setPlayingUI(false);
    stopWaveform();
  });
  audio.addEventListener("ended", () => {
    if (repeat) return;
    if (shuffle || index < tracks.length - 1) {
      loadTrack(nextIndex(), { autoplay: true });
    } else {
      setPlayingUI(false);
      seek.value = 0;
    seek.style.setProperty("--progress", "0%");
      timeCurrent.textContent = "0:00";
    }
  });

  if (config.contactEmail && contactForm) {
    contactForm.action = `https://formsubmit.co/${encodeURIComponent(config.contactEmail)}`;
  }

  renderTracks();
  renderSocials();
  drawWaveform();
  audio.volume = Number(volume.value);
  if (tracks.length) loadTrack(0);
})();
