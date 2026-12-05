(() => {
  const settings = window.PHUNK_SUPABASE;
  const { createClient } = window.supabase || {};
  if (!settings || !createClient) return;
  const client = createClient(settings.url, settings.key);
  const loginSection = document.getElementById("admin-login");
  const dashboard = document.getElementById("admin-dashboard");
  const loginForm = document.getElementById("login-form");
  const loginStatus = document.getElementById("login-status");
  const trackForm = document.getElementById("track-form");
  const uploadStatus = document.getElementById("upload-status");
  const trackList = document.getElementById("admin-track-list");
  const saveButton = document.getElementById("save-track");
  const cancelButton = document.getElementById("cancel-edit");
  let catalogue = [];
  let authChangeRefresh = false;

  const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[char]));
  const slug = (value) => String(value || "track").normalize("NFKD").replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,"").toLowerCase();
  const publicUrl = (bucket, path) => client.storage.from(bucket).getPublicUrl(path).data.publicUrl;

  async function refreshSession() {
    const { data: { session } } = await client.auth.getSession();
    loginSection.hidden = !!session;
    dashboard.hidden = !session;
    if (session) await loadCatalogue();
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginStatus.textContent = "Signing in…";
    const form = new FormData(loginForm);
    const { error } = await client.auth.signInWithPassword({
      email: form.get("email"), password: form.get("password")
    });
    loginStatus.textContent = error ? error.message : "Signed in.";
    if (!error) await refreshSession();
  });

  document.getElementById("logout-button").addEventListener("click", async () => {
    await client.auth.signOut();
    trackForm.reset();
    await refreshSession();
  });

  async function loadCatalogue() {
    trackList.innerHTML = "<p>Loading tracks…</p>";
    const { data, error } = await client.from("tracks").select("*")
      .order("sort_order", { ascending: true }).order("created_at", { ascending: false });
    if (error) {
      trackList.innerHTML = '<p class="admin-empty">Could not load catalogue: ' + safe(error.message) + "</p>";
      return;
    }
    catalogue = data || [];
    document.getElementById("track-count").textContent = catalogue.length + " TRACKS";
    trackList.innerHTML = catalogue.length ? catalogue.map((track) => {
      const art = track.artwork_path ? publicUrl("artwork", track.artwork_path) : "assets/album-art/art-1.svg";
      return '<article class="admin-track">' +
        '<img src="' + safe(art) + '" alt="">' +
        '<div class="admin-track-main"><strong>' + safe(track.title) + '</strong><span>' +
        safe(track.genre) + ' · ' + safe(track.bpm || "—") + ' BPM · ' + (track.is_published ? "PUBLISHED" : "DRAFT") +
        '</span></div><div class="admin-track-actions">' +
        '<button data-action="edit" data-id="' + track.id + '">EDIT</button>' +
        '<button data-action="publish" data-id="' + track.id + '">' + (track.is_published ? "UNPUBLISH" : "PUBLISH") + '</button>' +
        '<button class="danger" data-action="delete" data-id="' + track.id + '">DELETE</button>' +
        '</div></article>';
    }).join("") : '<p class="admin-empty">Your vault is empty. Upload your first track above.</p>';
  }

  function resetEditor() {
    trackForm.reset();
    trackForm.elements.id.value = "";
    trackForm.elements.artist.value = "Strange Soul";
    trackForm.elements.genre.value = "WEST COAST";
    trackForm.elements.audio.required = true;
    document.getElementById("editor-heading").textContent = "ADD A NEW TRACK";
    saveButton.textContent = "SAVE TRACK";
    cancelButton.hidden = true;
    uploadStatus.textContent = "";
  }
  cancelButton.addEventListener("click", resetEditor);

  trackList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const track = catalogue.find((item) => item.id === button.dataset.id);
    if (!track) return;
    if (button.dataset.action === "edit") {
      trackForm.elements.id.value = track.id;
      trackForm.elements.title.value = track.title;
      trackForm.elements.artist.value = track.artist;
      trackForm.elements.bpm.value = track.bpm ?? "";
      trackForm.elements.musical_key.value = track.musical_key || "";
      trackForm.elements.genre.value = track.genre || "";
      trackForm.elements.is_published.checked = track.is_published;
      trackForm.elements.audio.required = false;
      document.getElementById("editor-heading").textContent = "EDIT TRACK";
      saveButton.textContent = "UPDATE TRACK";
      cancelButton.hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (button.dataset.action === "publish") {
      button.disabled = true;
      const { error } = await client.from("tracks").update({ is_published: !track.is_published }).eq("id", track.id);
      if (error) uploadStatus.textContent = error.message;
      await loadCatalogue();
      return;
    }
    if (button.dataset.action === "delete") {
      if (!window.confirm('Delete "' + track.title + '" from the vault?')) return;
      button.disabled = true;
      const removals = [];
      if (track.audio_path) removals.push(client.storage.from("music").remove([track.audio_path]));
      if (track.artwork_path) removals.push(client.storage.from("artwork").remove([track.artwork_path]));
      const results = await Promise.all(removals);
      const failed = results.find((result) => result.error);
      if (failed) { uploadStatus.textContent = failed.error.message; button.disabled = false; return; }
      const { error } = await client.from("tracks").delete().eq("id", track.id);
      uploadStatus.textContent = error ? error.message : "Track deleted.";
      await loadCatalogue();
    }
  });

  function readAudioDuration(file) {
    return new Promise((resolve) => {
      const audio = document.createElement("audio");
      const url = URL.createObjectURL(file);
      audio.preload = "metadata";
      audio.onloadedmetadata = () => { const duration = Math.round(audio.duration || 0); URL.revokeObjectURL(url); resolve(duration); };
      audio.onerror = () => { URL.revokeObjectURL(url); resolve(0); };
      audio.src = url;
    });
  }

  trackForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    saveButton.disabled = true;
    const form = new FormData(trackForm);
    const id = String(form.get("id") || "");
    const existing = catalogue.find((item) => item.id === id);
    const audioFile = form.get("audio");
    const artFile = form.get("artwork");
    const hasAudio = audioFile instanceof File && audioFile.size > 0;
    const hasArt = artFile instanceof File && artFile.size > 0;
    if (!existing && !hasAudio) { uploadStatus.textContent = "Choose an MP3 to upload."; saveButton.disabled = false; return; }
    let uploadedAudioPath = null;
    let uploadedArtPath = null;
    try {
      uploadStatus.textContent = "Preparing your track…";
      const record = {
        title: String(form.get("title") || "").trim(),
        artist: String(form.get("artist") || "Strange Soul").trim(),
        bpm: form.get("bpm") ? Number(form.get("bpm")) : null,
        musical_key: String(form.get("musical_key") || "").trim() || null,
        genre: String(form.get("genre") || "WEST COAST").trim().toUpperCase(),
        is_published: form.get("is_published") === "on",
      };
      if (hasAudio) {
        const duration = await readAudioDuration(audioFile);
        const path = Date.now() + "-" + slug(record.title) + ".mp3";
        uploadStatus.textContent = "Uploading MP3…";
        const { error } = await client.storage.from("music").upload(path, audioFile, { contentType: "audio/mpeg", upsert: false });
        if (error) throw error;
        uploadedAudioPath = path;
        record.audio_path = path;
        record.duration_seconds = duration;
      } else if (existing) {
        record.audio_path = existing.audio_path;
        record.duration_seconds = existing.duration_seconds;
      }
      if (hasArt) {
        const extension = artFile.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        const path = Date.now() + "-" + slug(record.title) + "." + extension;
        uploadStatus.textContent = "Uploading artwork…";
        const { error } = await client.storage.from("artwork").upload(path, artFile, { contentType: artFile.type, upsert: false });
        if (error) throw error;
        uploadedArtPath = path;
        record.artwork_path = path;
      } else if (existing) {
        record.artwork_path = existing.artwork_path;
      }
      uploadStatus.textContent = "Saving track details…";
      const result = existing
        ? await client.from("tracks").update(record).eq("id", existing.id)
        : await client.from("tracks").insert(record);
      if (result.error) throw result.error;
      uploadStatus.textContent = record.is_published ? "Saved — your track is published in the public vault." : "Saved as a draft. Publish it whenever you're ready.";
      resetEditor();
      await loadCatalogue();
    } catch (error) {
      if (uploadedAudioPath) await client.storage.from("music").remove([uploadedAudioPath]);
      if (uploadedArtPath) await client.storage.from("artwork").remove([uploadedArtPath]);
      uploadStatus.textContent = error.message || "Upload failed. Please try again.";
    } finally {
      saveButton.disabled = false;
    }
  });

  client.auth.onAuthStateChange((_event, session) => {
    loginSection.hidden = !!session;
    dashboard.hidden = !session;
    if (session && !authChangeRefresh) {
      authChangeRefresh = true;
      setTimeout(() => { loadCatalogue().finally(() => { authChangeRefresh = false; }); }, 0);
    }
  });
  refreshSession();
})();
