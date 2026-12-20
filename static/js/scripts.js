// =====================================================
//  Bohao Li — Academic Homepage
//  Loads YAML config, Markdown sections, BGM & Lightbox.
// =====================================================

const CONTENT_DIR = 'contents/';
const CONFIG_FILE = 'config.yml';
const SECTION_NAMES = ['home', 'news', 'publications', 'awards', 'hobbies'];


function formatAudioTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}


function initMusicPlayer() {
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

    if (!player || !audio) {
        return { applyConfig: function () {} };
    }

    let currentSrc = audio.getAttribute('src') || 'static/assets/audio/bgm.mp3';
    let targetVolume = 0.35;
    let userPaused = false;
    let audioMissing = false;
    let fadeRaf = null;
    let unlockBound = false;

    const UNLOCK_EVENTS = ['pointerdown', 'mousedown', 'click', 'touchstart', 'keydown'];

    audio.volume = targetVolume;

    function updateVolumeUI() {
        player.classList.toggle('is-muted', audio.muted);
        if (volLabel) {
            volLabel.textContent = audio.muted ? 'Muted' : Math.round(targetVolume * 100) + '%';
        }
    }

    function updatePlayUI(playing, customStatus) {
        player.classList.toggle('is-playing', playing);
        if (playing) {
            player.classList.remove('is-awaiting-unlock');
        }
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
        const duration = 500;
        const start = performance.now();
        const startVol = Math.min(0.06, targetVolume);
        audio.volume = startVol;
        function step(now) {
            const p = Math.min(1, (now - start) / duration);
            audio.volume = startVol + (targetVolume - startVol) * p;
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
        UNLOCK_EVENTS.forEach((evt) => {
            document.removeEventListener(evt, handleFirstInteraction, true);
        });
    }

    function handleFirstInteraction(ev) {
        if (userPaused || audioMissing || !audio.paused) {
            unbindUnlock();
            return;
        }
        // Let direct clicks on the Play/Pause button go through its own handler cleanly
        if (toggleBtn && toggleBtn.contains(ev.target)) return;
        tryPlay(true);
    }

    function bindUnlock() {
        if (unlockBound || userPaused || audioMissing) return;
        unlockBound = true;
        UNLOCK_EVENTS.forEach((evt) => {
            document.addEventListener(evt, handleFirstInteraction, true);
        });
    }

    function tryPlay(withFade) {
        if (audioMissing || userPaused) return;
        if (!audio.paused) {
            unbindUnlock();
            updatePlayUI(true);
            return;
        }
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise
                .then(() => {
                    unbindUnlock();
                    if (withFade) fadeVolumeIn();
                    updatePlayUI(true);
                })
                .catch(() => {
                    if (audioMissing || userPaused) return;
                    player.classList.add('is-awaiting-unlock');
                    updatePlayUI(false, 'Tap to play');
                    bindUnlock();
                });
        } else {
            unbindUnlock();
            updatePlayUI(true);
        }
    }

    /* ---- Audio lifecycle & multi-hook autoplay on open / refresh ---- */
    audio.addEventListener('loadedmetadata', () => {
        audioMissing = false;
        if (durEl && Number.isFinite(audio.duration)) {
            durEl.textContent = formatAudioTime(audio.duration);
        }
    });

    audio.addEventListener('canplay', () => {
        if (!userPaused && audio.paused) {
            tryPlay(true);
        }
    });

    audio.addEventListener('timeupdate', () => {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
        const pct = Math.min(100, (audio.currentTime / audio.duration) * 100);
        if (progressFill) progressFill.style.width = pct.toFixed(2) + '%';
        if (progressHit) progressHit.setAttribute('aria-valuenow', String(Math.round(pct)));
        if (curEl) curEl.textContent = formatAudioTime(audio.currentTime);
    });

    audio.addEventListener('play', () => {
        unbindUnlock();
        updatePlayUI(true);
    });

    audio.addEventListener('pause', () => {
        if (!audioMissing) updatePlayUI(false);
    });

    audio.addEventListener('error', () => {
        audioMissing = true;
        unbindUnlock();
        player.classList.remove('is-awaiting-unlock');
        updatePlayUI(false, 'Add bgm.mp3');
    });

    // Retry autoplay on full page load, BFCache restore, and WeChat mobile WebView ready
    window.addEventListener('load', () => {
        if (!userPaused && audio.paused) tryPlay(true);
    });
    window.addEventListener('pageshow', () => {
        if (!userPaused && audio.paused) tryPlay(true);
    });
    document.addEventListener('WeixinJSBridgeReady', () => {
        if (!userPaused && audio.paused) tryPlay(true);
    }, false);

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
                player.classList.remove('is-awaiting-unlock');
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
    // Kick off autoplay immediately without waiting for async config.yml fetch
    if (!audio.paused) {
        updatePlayUI(true);
    } else {
        tryPlay(true);
    }

    return {
        applyConfig: function (cfg) {
            if (!cfg) return;
            if (coverImg && cfg['music-cover']) {
                coverImg.src = cfg['music-cover'];
            }
            if (coverImg && cfg['music-album']) {
                coverImg.alt = cfg['music-album'];
            }
            if (cfg['music-volume'] !== undefined) {
                const rawVol = Number(cfg['music-volume']);
                if (Number.isFinite(rawVol)) {
                    targetVolume = Math.min(1, Math.max(0.05, rawVol));
                    if (!fadeRaf && !audio.muted) {
                        audio.volume = targetVolume;
                    }
                    updateVolumeUI();
                }
            }
            if (cfg['music-src'] && cfg['music-src'] !== currentSrc) {
                currentSrc = cfg['music-src'];
                audioMissing = false;
                audio.src = currentSrc;
                if (!userPaused) tryPlay(true);
            }
        }
    };
}


function initLightbox() {
    const lightbox = document.getElementById('photo-lightbox');
    const imgEl = document.getElementById('photo-lightbox-img');
    const capEl = document.getElementById('photo-lightbox-cap');
    const closeBtn = document.getElementById('photo-lightbox-close');
    if (!lightbox || !imgEl) return;

    function openBox(src, caption) {
        imgEl.src = src;
        imgEl.alt = caption || '';
        if (capEl) {
            capEl.textContent = caption || '';
            capEl.style.display = caption ? 'block' : 'none';
        }
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
    }

    function closeBox() {
        lightbox.classList.remove('is-open');
        lightbox.setAttribute('aria-hidden', 'true');
    }

    document.addEventListener('click', (e) => {
        const fig = e.target.closest('.life-photo');
        if (fig) {
            const pic = fig.querySelector('img');
            if (pic && pic.getAttribute('src')) {
                const cap = fig.getAttribute('data-caption') || (fig.querySelector('figcaption') ? fig.querySelector('figcaption').textContent : pic.alt);
                openBox(pic.src, cap);
            }
            return;
        }
        if (e.target === lightbox || (closeBtn && closeBtn.contains(e.target))) {
            closeBox();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && lightbox.classList.contains('is-open')) {
            closeBox();
        }
    });
}


window.addEventListener('DOMContentLoaded', () => {
    initLightbox();
    const musicCtrl = initMusicPlayer();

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
            musicCtrl.applyConfig(yml);
        })
        .catch((err) => {
            console.error('config.yml load failed:', err);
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
