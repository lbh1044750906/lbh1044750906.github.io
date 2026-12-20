// =====================================================
//  Bohao Li — Academic Homepage
//  Loads YAML config, Markdown sections, and BGM player.
// =====================================================

const CONTENT_DIR = 'contents/';
const CONFIG_FILE = 'config.yml';
const SECTION_NAMES = ['home', 'news', 'publications', 'awards'];


function formatAudioTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}


function initMusicPlayer(cfg) {
    const player = document.getElementById('music-player');
    const audio = document.getElementById('bgm-audio');
    const coverImg = document.getElementById('mp-cover-img');
    const statusEl = document.getElementById('mp-status');
    const toggleBtn = document.getElementById('mp-toggle-btn');
    const toggleLabel = document.getElementById('mp-toggle-label');
    const muteBtn = document.getElementById('mp-mute-btn');
    const volLabel = document.getElementById('mp-vol-label');
    const progressHit = document.getElementById('mp-progress-hit');
    const progressFill = document.getElementById('mp-progress-fill');
    const curEl = document.getElementById('mp-current');
    const durEl = document.getElementById('mp-duration');

    if (!player || !audio) return;

    const src = (cfg && cfg['music-src']) ? cfg['music-src'] : 'static/assets/audio/bgm.mp3';
    const rawVol = cfg && cfg['music-volume'] !== undefined ? Number(cfg['music-volume']) : 0.35;
    const targetVolume = Number.isFinite(rawVol) ? Math.min(1, Math.max(0.05, rawVol)) : 0.35;

    let userPaused = false;
    let audioMissing = false;
    let fadeRaf = null;
    let unlockBound = false;

    if (coverImg && cfg && cfg['music-cover']) {
        coverImg.src = cfg['music-cover'];
    }
    if (coverImg && cfg && cfg['music-album']) {
        coverImg.alt = cfg['music-album'];
    }

    audio.src = src;
    audio.volume = targetVolume;

    function updateVolumeUI() {
        player.classList.toggle('is-muted', audio.muted);
        if (volLabel) {
            volLabel.textContent = audio.muted ? 'Muted' : Math.round(targetVolume * 100) + '%';
        }
    }

    function updatePlayUI(playing, customStatus) {
        player.classList.toggle('is-playing', playing);
        if (toggleLabel) toggleLabel.textContent = playing ? 'Pause' : 'Play';
        if (statusEl) {
            if (customStatus) {
                statusEl.textContent = customStatus;
            } else {
                statusEl.textContent = playing ? 'Now Playing' : 'Paused';
            }
        }
    }

    function fadeVolumeIn() {
        if (fadeRaf) cancelAnimationFrame(fadeRaf);
        if (audio.muted) {
            audio.volume = targetVolume;
            return;
        }
        const duration = 850;
        const start = performance.now();
        audio.volume = 0.01;
        function step(now) {
            const p = Math.min(1, (now - start) / duration);
            audio.volume = 0.01 + (targetVolume - 0.01) * p;
            if (p < 1 && !audio.paused && !audio.muted) {
                fadeRaf = requestAnimationFrame(step);
            } else {
                audio.volume = targetVolume;
                fadeRaf = null;
            }
        }
        fadeRaf = requestAnimationFrame(step);
    }

    function unbindUnlock() {
        if (!unlockBound) return;
        unlockBound = false;
        document.removeEventListener('pointerdown', handleFirstInteraction, true);
        document.removeEventListener('keydown', handleFirstInteraction, true);
    }

    function handleFirstInteraction(ev) {
        unbindUnlock();
        if (userPaused || audioMissing || !audio.paused) return;
        // If user clicked directly on the play/pause button, let its click handler run once
        if (toggleBtn && toggleBtn.contains(ev.target)) return;
        tryPlay(true);
    }

    function bindUnlock() {
        if (unlockBound || userPaused || audioMissing) return;
        unlockBound = true;
        document.addEventListener('pointerdown', handleFirstInteraction, true);
        document.addEventListener('keydown', handleFirstInteraction, true);
    }

    function tryPlay(withFade) {
        if (audioMissing) return;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise
                .then(() => {
                    unbindUnlock();
                    if (withFade) fadeVolumeIn();
                    updatePlayUI(true);
                })
                .catch(() => {
                    if (audioMissing) return;
                    updatePlayUI(false, 'Tap to play');
                    bindUnlock();
                });
        } else {
            updatePlayUI(true);
        }
    }

    /* ---- Audio events ---- */
    audio.addEventListener('loadedmetadata', () => {
        audioMissing = false;
        if (durEl) durEl.textContent = formatAudioTime(audio.duration);
    });

    audio.addEventListener('timeupdate', () => {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
        const pct = Math.min(100, (audio.currentTime / audio.duration) * 100);
        if (progressFill) progressFill.style.width = pct.toFixed(2) + '%';
        if (progressHit) progressHit.setAttribute('aria-valuenow', String(Math.round(pct)));
        if (curEl) curEl.textContent = formatAudioTime(audio.currentTime);
    });

    audio.addEventListener('play', () => updatePlayUI(true));
    audio.addEventListener('pause', () => {
        if (!audioMissing) updatePlayUI(false);
    });

    audio.addEventListener('error', () => {
        audioMissing = true;
        unbindUnlock();
        updatePlayUI(false, 'Add bgm.mp3');
    });

    /* ---- User controls ---- */
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            if (audioMissing) return;
            if (audio.paused) {
                userPaused = false;
                tryPlay(true);
            } else {
                userPaused = true;
                unbindUnlock();
                if (fadeRaf) cancelAnimationFrame(fadeRaf);
                audio.pause();
                updatePlayUI(false);
            }
        });
    }

    if (muteBtn) {
        muteBtn.addEventListener('click', () => {
            audio.muted = !audio.muted;
            updateVolumeUI();
        });
    }

    function seekByClientX(clientX) {
        if (!progressHit || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
        const rect = progressHit.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        audio.currentTime = ratio * audio.duration;
    }

    if (progressHit) {
        progressHit.addEventListener('click', (e) => seekByClientX(e.clientX));
        progressHit.addEventListener('keydown', (e) => {
            if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
            if (e.key === 'ArrowRight') {
                audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
            } else if (e.key === 'ArrowLeft') {
                audio.currentTime = Math.max(0, audio.currentTime - 5);
            }
        });
    }

    updateVolumeUI();
    tryPlay(true);
}


window.addEventListener('DOMContentLoaded', () => {

    /* ---- Load YAML config ---- */
    fetch(CONTENT_DIR + CONFIG_FILE)
        .then((resp) => resp.text())
        .then((text) => {
            const yml = jsyaml.load(text) || {};
            Object.keys(yml).forEach((key) => {
                const value = yml[key];
                // 1) data-config="key" attributes
                document.querySelectorAll('[data-config="' + key + '"]').forEach((el) => {
                    el.innerHTML = value;
                });
                // 2) legacy id="key" elements
                const byId = document.getElementById(key);
                if (byId) byId.innerHTML = value;
                // 3) <title>
                if (key === 'title') {
                    document.title = value;
                }
            });
            initMusicPlayer(yml);
        })
        .catch((err) => {
            console.error('config.yml load failed:', err);
            initMusicPlayer({});
        });


    /* ---- Load Markdown sections ---- */
    marked.use({
        mangle: false,
        headerIds: false,
        gfm: true,
        breaks: false
    });

    SECTION_NAMES.forEach((name) => {
        fetch(CONTENT_DIR + name + '.md')
            .then((resp) => resp.text())
            .then((md) => {
                const html = marked.parse(md);
                const el = document.getElementById(name + '-md');
                if (el) el.innerHTML = html;
            })
            .catch((err) => console.error(name + '.md load failed:', err));
    });
});
