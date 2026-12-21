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
    const stage = document.getElementById('lb-stage');
    const track = document.getElementById('lb-track');
    const capEl = document.getElementById('photo-lightbox-cap');
    const counterEl = document.getElementById('lb-counter');
    const thumbsEl = document.getElementById('lb-thumbs');
    const prevBtn = document.getElementById('lb-prev');
    const nextBtn = document.getElementById('lb-next');
    const closeBtn = document.getElementById('photo-lightbox-close');
    if (!lightbox || !stage || !track) return;

    let items = [];
    let slideEls = [];
    let thumbEls = [];
    let activeIndex = 0;
    let isOpen = false;
    let isWideMode = false;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragDeltaX = 0;
    let dragStartTime = 0;
    let dragLockedAxis = null;
    let activePointerId = null;
    let suppressNextClick = false;
    let wheelCooldown = 0;

    function collectGalleryPhotos(targetFig) {
        const scope = (targetFig && (targetFig.closest('.color-panel') || targetFig.closest('.travel-panel') || targetFig.closest('.life-gallery') || targetFig.closest('.life-card'))) || document;
        const figs = Array.from(scope.querySelectorAll('.life-photo'));
        const list = [];
        figs.forEach((fig) => {
            const pic = fig.querySelector('img');
            if (!pic || !pic.getAttribute('src')) return;
            const figcap = fig.querySelector('figcaption');
            const cap = fig.getAttribute('data-caption') || (figcap ? figcap.textContent.trim() : '') || pic.alt || '';
            const naturalWide = pic.naturalWidth && pic.naturalHeight && (pic.naturalWidth / pic.naturalHeight > 1.85);
            list.push({
                el: fig,
                src: pic.src,
                alt: pic.alt || cap,
                caption: cap,
                isWide: fig.classList.contains('color-figure') || Boolean(naturalWide)
            });
        });
        return list;
    }

    function getMetrics() {
        const vw = window.innerWidth || 1280;
        const isMobile = vw <= 720;
        let cardW;
        if (isWideMode) {
            if (items.length <= 1) {
                cardW = isMobile
                    ? Math.round(vw * 0.94)
                    : Math.min(1360, Math.round(vw * 0.90));
            } else {
                cardW = isMobile
                    ? Math.round(vw * 0.86)
                    : Math.min(1160, Math.round(vw * 0.78));
            }
        } else {
            cardW = isMobile
                ? Math.min(460, Math.round(vw * 0.78))
                : Math.min(720, Math.round(vw * 0.54));
        }
        const s1 = isMobile ? 0.80 : 0.76;
        const s2 = isMobile ? 0.62 : 0.58;
        const gap = isMobile ? 14 : 26;
        const step1 = cardW * (0.5 + s1 * 0.5) + gap;
        const step2 = step1 + cardW * (s1 * 0.5 + s2 * 0.5) + gap;
        const step3 = cardW * s2 + gap;
        return { cardW, s1, s2, step1, step2, step3 };
    }

    function computeSlidePose(rel, m) {
        const absR = Math.abs(rel);
        const sign = rel < 0 ? -1 : 1;
        let x, scale, opacity, blur, zIndex;

        if (absR <= 1) {
            x = sign * absR * m.step1;
            scale = 1 - (1 - m.s1) * absR;
            opacity = 1 - 0.34 * absR;
            blur = 0.6 * absR;
            zIndex = absR < 0.5 ? 30 : 20;
        } else if (absR <= 2) {
            const t = absR - 1;
            x = sign * (m.step1 + (m.step2 - m.step1) * t);
            scale = m.s1 - (m.s1 - m.s2) * t;
            opacity = 0.66 - 0.36 * t;
            blur = 0.6 + 0.8 * t;
            zIndex = 12;
        } else {
            const t = Math.min(1, absR - 2);
            x = sign * (m.step2 + (absR - 2) * m.step3);
            scale = m.s2 - 0.12 * t;
            opacity = Math.max(0, 0.30 * (1 - t));
            blur = 1.4;
            zIndex = 4;
        }

        return { x, scale, opacity, blur, zIndex };
    }

    function renderSlides(dragOffsetX) {
        if (!slideEls.length) return;
        const m = getMetrics();
        const shift = dragOffsetX ? (-dragOffsetX / m.step1) : 0;

        slideEls.forEach((slide, idx) => {
            const rel = idx - activeIndex - shift;
            const pose = computeSlidePose(rel, m);
            slide.style.width = m.cardW + 'px';
            slide.style.transform =
                'translate3d(calc(-50% + ' + pose.x.toFixed(1) + 'px), -50%, 0) scale(' + pose.scale.toFixed(4) + ')';
            slide.style.opacity = pose.opacity.toFixed(3);
            slide.style.zIndex = String(pose.zIndex);
            slide.style.filter = pose.blur > 0.05
                ? 'brightness(0.94) blur(' + pose.blur.toFixed(2) + 'px)'
                : 'none';

            const isCenter = idx === activeIndex;
            const isVisibleSide = !isCenter && Math.abs(idx - activeIndex) <= 2;
            slide.classList.toggle('is-active', isCenter);
            slide.classList.toggle('is-side', isVisibleSide);
            slide.style.pointerEvents = (isCenter || isVisibleSide) ? 'auto' : 'none';
        });
    }

    function updateMetaUI() {
        const cur = items[activeIndex];
        if (capEl && cur) {
            capEl.textContent = cur.caption || cur.alt || '';
            capEl.style.display = (cur.caption || cur.alt) ? 'inline' : 'none';
        }
        if (counterEl) {
            counterEl.textContent = (activeIndex + 1) + ' / ' + items.length;
        }
        const multi = items.length > 1;
        if (prevBtn) {
            prevBtn.classList.toggle('is-hidden', !multi);
            prevBtn.disabled = activeIndex <= 0;
        }
        if (nextBtn) {
            nextBtn.classList.toggle('is-hidden', !multi);
            nextBtn.disabled = activeIndex >= items.length - 1;
        }
        if (thumbsEl) {
            thumbsEl.classList.toggle('is-hidden', !multi);
        }
        thumbEls.forEach((btn, idx) => {
            const active = idx === activeIndex;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
            if (active && typeof btn.scrollIntoView === 'function') {
                btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            }
        });
    }

    function goTo(index) {
        if (!items.length) return;
        const clamped = Math.max(0, Math.min(items.length - 1, index));
        activeIndex = clamped;
        renderSlides(0);
        updateMetaUI();
    }

    function buildGalleryDOM() {
        track.innerHTML = '';
        if (thumbsEl) thumbsEl.innerHTML = '';
        slideEls = [];
        thumbEls = [];

        items.forEach((item, idx) => {
            const slide = document.createElement('div');
            slide.className = 'lb-slide';
            slide.setAttribute('data-index', String(idx));

            const frame = document.createElement('div');
            frame.className = 'lb-slide-frame';

            const img = document.createElement('img');
            img.src = item.src;
            img.alt = item.alt;
            img.draggable = false;

            frame.appendChild(img);
            slide.appendChild(frame);
            track.appendChild(slide);
            slideEls.push(slide);

            if (thumbsEl) {
                const tBtn = document.createElement('button');
                tBtn.type = 'button';
                tBtn.className = 'lb-thumb';
                tBtn.setAttribute('role', 'tab');
                tBtn.setAttribute('aria-label', item.caption || ('Photo ' + (idx + 1)));
                tBtn.setAttribute('data-index', String(idx));
                const tImg = document.createElement('img');
                tImg.src = item.src;
                tImg.alt = '';
                tImg.draggable = false;
                tBtn.appendChild(tImg);
                thumbsEl.appendChild(tBtn);
                thumbEls.push(tBtn);
            }
        });
    }

    function openBox(targetFig) {
        items = collectGalleryPhotos(targetFig);
        if (!items.length) return;
        const foundIdx = items.findIndex((it) => it.el === targetFig);
        activeIndex = foundIdx >= 0 ? foundIdx : 0;
        isWideMode = Boolean(items[activeIndex] && items[activeIndex].isWide);
        lightbox.classList.toggle('is-wide-mode', isWideMode);

        buildGalleryDOM();
        // Position slides instantly without intro sweep, then fade lightbox in
        stage.classList.add('is-dragging');
        renderSlides(0);
        updateMetaUI();
        void stage.offsetWidth;
        stage.classList.remove('is-dragging');

        isOpen = true;
        document.body.classList.add('lb-scroll-lock');
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
    }

    function closeBox() {
        if (!isOpen) return;
        isOpen = false;
        isDragging = false;
        stage.classList.remove('is-dragging');
        document.body.classList.remove('lb-scroll-lock');
        lightbox.classList.remove('is-open', 'is-wide-mode');
        isWideMode = false;
        lightbox.setAttribute('aria-hidden', 'true');
    }

    /* ---- Pointer drag / swipe interaction on the filmstrip stage ---- */
    stage.addEventListener('pointerdown', (e) => {
        if (!isOpen || items.length <= 1) return;
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target.closest('.lb-nav')) return;

        isDragging = true;
        activePointerId = e.pointerId;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragDeltaX = 0;
        dragStartTime = performance.now();
        dragLockedAxis = null;
    });

    stage.addEventListener('pointermove', (e) => {
        if (!isDragging || e.pointerId !== activePointerId) return;
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;

        if (!dragLockedAxis) {
            if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
            dragLockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
            if (dragLockedAxis === 'x') {
                stage.classList.add('is-dragging');
                if (typeof stage.setPointerCapture === 'function') {
                    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
                }
            } else {
                isDragging = false;
                return;
            }
        }

        // Gentle rubber-band resistance at first / last photo
        let effectiveDx = dx;
        if ((activeIndex === 0 && dx > 0) || (activeIndex === items.length - 1 && dx < 0)) {
            effectiveDx = dx * 0.28;
        }
        dragDeltaX = effectiveDx;
        renderSlides(dragDeltaX);
    });

    function finishDrag(e) {
        if (!isDragging || (e && e.pointerId !== undefined && e.pointerId !== activePointerId)) return;
        const wasHorizontal = dragLockedAxis === 'x';
        isDragging = false;
        activePointerId = null;
        dragLockedAxis = null;
        stage.classList.remove('is-dragging');

        if (!wasHorizontal) return;

        const m = getMetrics();
        const elapsed = Math.max(1, performance.now() - dragStartTime);
        const velocity = Math.abs(dragDeltaX) / elapsed;
        const threshold = m.step1 * 0.16;

        if (Math.abs(dragDeltaX) > 10) {
            suppressNextClick = true;
            setTimeout(() => { suppressNextClick = false; }, 120);
        }

        if ((dragDeltaX < -threshold || (dragDeltaX < -28 && velocity > 0.35)) && activeIndex < items.length - 1) {
            goTo(activeIndex + 1);
        } else if ((dragDeltaX > threshold || (dragDeltaX > 28 && velocity > 0.35)) && activeIndex > 0) {
            goTo(activeIndex - 1);
        } else {
            renderSlides(0);
        }
        dragDeltaX = 0;
    }

    stage.addEventListener('pointerup', finishDrag);
    stage.addEventListener('pointercancel', finishDrag);

    /* ---- Trackpad horizontal swipe / mouse wheel navigation ---- */
    stage.addEventListener('wheel', (e) => {
        if (!isOpen || items.length <= 1) return;
        const dominant = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(dominant) < 18) return;
        e.preventDefault();
        const now = performance.now();
        if (now < wheelCooldown) return;
        wheelCooldown = now + 320;
        if (dominant > 0 && activeIndex < items.length - 1) {
            goTo(activeIndex + 1);
        } else if (dominant < 0 && activeIndex > 0) {
            goTo(activeIndex - 1);
        }
    }, { passive: false });

    /* ---- Click handlers (open, side-slide select, arrows, thumbs, backdrop close) ---- */
    document.addEventListener('click', (e) => {
        if (suppressNextClick) return;

        const fig = e.target.closest('.life-photo');
        if (fig) {
            openBox(fig);
            return;
        }

        if (!isOpen) return;

        if (closeBtn && closeBtn.contains(e.target)) {
            closeBox();
            return;
        }

        if (prevBtn && prevBtn.contains(e.target)) {
            goTo(activeIndex - 1);
            return;
        }

        if (nextBtn && nextBtn.contains(e.target)) {
            goTo(activeIndex + 1);
            return;
        }

        const thumb = e.target.closest('.lb-thumb');
        if (thumb && thumbsEl && thumbsEl.contains(thumb)) {
            const idx = Number(thumb.getAttribute('data-index'));
            if (Number.isFinite(idx)) goTo(idx);
            return;
        }

        const slide = e.target.closest('.lb-slide');
        if (slide && track.contains(slide)) {
            const idx = Number(slide.getAttribute('data-index'));
            if (Number.isFinite(idx) && idx !== activeIndex) {
                goTo(idx);
            } else if (isWideMode && items.length <= 1) {
                closeBox();
            }
            return;
        }

        // Click on empty blurred backdrop closes lightbox
        if (e.target === lightbox || e.target === stage || e.target === track) {
            closeBox();
        }
    });

    /* ---- Keyboard shortcuts & responsive resize ---- */
    document.addEventListener('keydown', (e) => {
        if (!isOpen) return;
        if (e.key === 'Escape') {
            closeBox();
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            goTo(activeIndex - 1);
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            goTo(activeIndex + 1);
        }
    });

    window.addEventListener('resize', () => {
        if (isOpen) renderSlides(0);
    });
}


function syncSingleRowGalleries() {
    document.querySelectorAll('.life-gallery.is-single-row-5').forEach((gallery) => {
        const photos = Array.from(gallery.querySelectorAll('.life-photo'));
        photos.forEach((fig) => {
            fig.classList.remove('has-more-overlay');
            const oldBadge = fig.querySelector('.life-photo-more');
            if (oldBadge) oldBadge.remove();
        });
        if (photos.length > 5) {
            const extra = photos.length - 5;
            const fifth = photos[4];
            fifth.classList.add('has-more-overlay');
            const overlay = document.createElement('span');
            overlay.className = 'life-photo-more';
            overlay.setAttribute('aria-hidden', 'true');
            overlay.innerHTML = '<span>+' + extra + '</span><small>' + photos.length + ' photos</small>';
            fifth.appendChild(overlay);
        }
    });
}


function initTravelTabs() {
    document.addEventListener('click', (e) => {
        const tab = e.target.closest('.travel-tab[data-travel-tab]');
        if (!tab) return;
        const key = tab.getAttribute('data-travel-tab');
        const card = tab.closest('.life-card') || document;
        const tabs = card.querySelectorAll('.travel-tab[data-travel-tab]');
        const panels = card.querySelectorAll('.travel-panel[data-travel-panel]');

        tabs.forEach((t) => {
            const active = t === tab;
            t.classList.toggle('is-active', active);
            t.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        panels.forEach((p) => {
            const active = p.getAttribute('data-travel-panel') === key;
            p.classList.toggle('is-active', active);
        });
    });
}


function formatStatCount(val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return '--';
    return Math.round(n).toLocaleString('en-US');
}


function initSidebarStats(cfg) {
    const viewsEl = document.getElementById('sb-views-count');
    const likesEl = document.getElementById('sb-likes-count');
    const likeBtn = document.getElementById('sb-like-btn');
    const likeRow = likeBtn ? likeBtn.closest('.sb-like-row') : null;
    if (!viewsEl && !likeBtn) return;

    const supabaseUrl = (cfg && cfg['supabase-url'])
        ? String(cfg['supabase-url']).trim().replace(/\/+$/, '')
        : '';
    const supabaseKey = (cfg && cfg['supabase-anon-key'])
        ? String(cfg['supabase-anon-key']).trim()
        : '';
    const viewsBase = (cfg && Number.isFinite(Number(cfg['stats-views-base'])))
        ? Number(cfg['stats-views-base']) : 0;
    const likesBase = (cfg && Number.isFinite(Number(cfg['stats-likes-base'])))
        ? Number(cfg['stats-likes-base']) : 0;

    const LS_DEVICE_KEY = 'bohli_homepage_device_id_v1';
    const LS_LIKED_KEY = 'bohli_homepage_liked_v2';
    const LS_VIEWS_CACHE = 'bohli_homepage_views_cache_v2';
    const LS_LIKES_CACHE = 'bohli_homepage_likes_cache_v2';
    const COOKIE_DEV_NAME = 'bohli_dev_id';
    const VERCOUNT_URL = 'https://events.vercount.one/api/v2/log';

    function readCookie(name) {
        try {
            const parts = (document.cookie || '').split(';');
            for (let i = 0; i < parts.length; i++) {
                const kv = parts[i].trim();
                if (kv.indexOf(name + '=') === 0) {
                    return decodeURIComponent(kv.slice(name.length + 1));
                }
            }
        } catch (_) {}
        return '';
    }

    function writeCookie(name, value) {
        try {
            document.cookie = name + '=' + encodeURIComponent(value)
                + '; path=/; max-age=315360000; SameSite=Lax';
        } catch (_) {}
    }

    function generateDeviceId() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return 'dev-' + window.crypto.randomUUID();
        }
        const bytes = new Uint8Array(16);
        if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
            window.crypto.getRandomValues(bytes);
        } else {
            for (let i = 0; i < bytes.length; i++) {
                bytes[i] = Math.floor(Math.random() * 256);
            }
        }
        let hex = '';
        for (let i = 0; i < bytes.length; i++) {
            hex += bytes[i].toString(16).padStart(2, '0');
        }
        return 'dev-' + hex;
    }

    function getOrCreateDeviceId() {
        let id = '';
        try { id = localStorage.getItem(LS_DEVICE_KEY) || ''; } catch (_) {}
        if (!id || id.length < 8) {
            id = readCookie(COOKIE_DEV_NAME);
        }
        if (!id || id.length < 8) {
            id = generateDeviceId();
        }
        try { localStorage.setItem(LS_DEVICE_KEY, id); } catch (_) {}
        writeCookie(COOKIE_DEV_NAME, id);
        return id;
    }

    const deviceId = getOrCreateDeviceId();

    let isLiked = false;
    try {
        isLiked = localStorage.getItem(LS_LIKED_KEY) === '1';
    } catch (_) {}

    let likesRemoteCount = null;
    let likeBusy = false;

    function fetchJsonTimeout(url, options, timeoutMs) {
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const opts = Object.assign({}, options || {});
        if (controller) opts.signal = controller.signal;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs || 7000) : null;
        return fetch(url, opts)
            .then((resp) => {
                if (timer) clearTimeout(timer);
                if (!resp.ok) throw new Error('HTTP ' + resp.status);
                return resp.json();
            })
            .catch((err) => {
                if (timer) clearTimeout(timer);
                throw err;
            });
    }

    function callSupabaseRpc(fnName, payload) {
        const headers = {
            'Content-Type': 'application/json',
            'apikey': supabaseKey
        };
        // Legacy Supabase anon keys are 3-part JWTs; newer sb_publishable_* keys use apikey only
        if (supabaseKey.split('.').length === 3) {
            headers['Authorization'] = 'Bearer ' + supabaseKey;
        }
        return fetchJsonTimeout(
            supabaseUrl + '/rest/v1/rpc/' + fnName,
            {
                method: 'POST',
                headers: headers,
                body: JSON.stringify(payload || {})
            },
            7500
        );
    }

    function setLikeUI(liked, countVal, animate) {
        if (likeBtn) {
            likeBtn.classList.toggle('is-liked', liked);
            likeBtn.setAttribute('aria-pressed', liked ? 'true' : 'false');
            likeBtn.disabled = Boolean(liked);
            likeBtn.title = liked ? 'Liked on this device · Thank you!' : 'Like this homepage';
            if (animate) {
                likeBtn.classList.remove('is-popping');
                void likeBtn.offsetWidth;
                likeBtn.classList.add('is-popping');
            }
        }
        if (likeRow) {
            likeRow.classList.toggle('is-liked', liked);
        }
        if (likesEl && countVal !== null && countVal !== undefined) {
            likesEl.textContent = formatStatCount(Math.max(0, countVal));
        }
    }

    /* ---- Mode A: Global Sync via Supabase (Recommended) ---- */
    if (supabaseUrl && supabaseKey) {
        setLikeUI(isLiked, null, false);

        callSupabaseRpc('record_page_view', { p_device_id: deviceId })
            .then((data) => {
                if (data && typeof data.views === 'number' && viewsEl) {
                    const totalViews = Math.max(1, data.views + viewsBase);
                    viewsEl.textContent = formatStatCount(totalViews);
                    try { localStorage.setItem(LS_VIEWS_CACHE, String(totalViews)); } catch (_) {}
                }
                if (data && typeof data.likes === 'number') {
                    likesRemoteCount = Math.max(0, data.likes);
                    if (data.liked) {
                        isLiked = true;
                        try { localStorage.setItem(LS_LIKED_KEY, '1'); } catch (_) {}
                    }
                    setLikeUI(isLiked, likesRemoteCount + likesBase, false);
                    try { localStorage.setItem(LS_LIKES_CACHE, String(likesRemoteCount)); } catch (_) {}
                }
            })
            .catch((err) => {
                console.warn('[Homepage Stats] Supabase sync failed, using cached values:', err);
                if (viewsEl) {
                    let cachedV = 0;
                    try { cachedV = Number(localStorage.getItem(LS_VIEWS_CACHE)) || 0; } catch (_) {}
                    if (cachedV > 0) viewsEl.textContent = formatStatCount(cachedV);
                }
                let cachedL = null;
                try {
                    const rawL = localStorage.getItem(LS_LIKES_CACHE);
                    if (rawL !== null) cachedL = Number(rawL);
                } catch (_) {}
                if (Number.isFinite(cachedL)) {
                    likesRemoteCount = Math.max(0, cachedL);
                    setLikeUI(isLiked, likesRemoteCount + likesBase, false);
                }
            });

        if (likeBtn) {
            likeBtn.addEventListener('click', () => {
                // Strictly one like per device
                if (isLiked || likeBusy) return;
                likeBusy = true;

                const prevCount = likesRemoteCount;
                const optimisticCount = (prevCount !== null ? prevCount : 0) + 1;
                setLikeUI(true, optimisticCount + likesBase, true);

                callSupabaseRpc('record_site_like', { p_device_id: deviceId })
                    .then((data) => {
                        isLiked = true;
                        try { localStorage.setItem(LS_LIKED_KEY, '1'); } catch (_) {}
                        if (data && typeof data.likes === 'number') {
                            likesRemoteCount = Math.max(0, data.likes);
                            setLikeUI(true, likesRemoteCount + likesBase, false);
                            try { localStorage.setItem(LS_LIKES_CACHE, String(likesRemoteCount)); } catch (_) {}
                        }
                        if (data && typeof data.views === 'number' && viewsEl) {
                            viewsEl.textContent = formatStatCount(Math.max(1, data.views + viewsBase));
                        }
                    })
                    .catch((err) => {
                        console.warn('[Homepage Stats] Like request failed:', err);
                        // Revert lock if request did not reach Supabase so user can retry
                        isLiked = false;
                        setLikeUI(false, prevCount !== null ? prevCount + likesBase : null, false);
                    })
                    .finally(() => {
                        likeBusy = false;
                    });
            });
        }
        return;
    }

    /* ---- Mode B: Fallback before Supabase is configured in contents/config.yml ---- */
    console.info('[Homepage Stats] Fill supabase-url and supabase-anon-key in contents/config.yml to enable global sync.');

    if (viewsEl) {
        fetchJsonTimeout(VERCOUNT_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: window.location.href, token: '' })
        }, 5500)
            .then((res) => {
                const pv = res && res.data && Number(res.data.site_pv);
                if (Number.isFinite(pv) && pv > 0) {
                    const total = pv + viewsBase;
                    viewsEl.textContent = formatStatCount(total);
                    try { localStorage.setItem(LS_VIEWS_CACHE, String(total)); } catch (_) {}
                    return;
                }
                throw new Error('Invalid vercount payload');
            })
            .catch(() => {
                let cached = 0;
                try { cached = Number(localStorage.getItem(LS_VIEWS_CACHE)) || 0; } catch (_) {}
                const fallback = Math.max(1, cached + 1, viewsBase + 1);
                viewsEl.textContent = formatStatCount(fallback);
                try { localStorage.setItem(LS_VIEWS_CACHE, String(fallback)); } catch (_) {}
            });
    }

    if (likeBtn) {
        let cachedL = 0;
        try { cachedL = Number(localStorage.getItem(LS_LIKES_CACHE)) || 0; } catch (_) {}
        likesRemoteCount = Math.max(isLiked ? 1 : 0, cachedL);
        setLikeUI(isLiked, likesRemoteCount + likesBase, false);

        likeBtn.addEventListener('click', () => {
            if (isLiked) return;
            isLiked = true;
            likesRemoteCount += 1;
            setLikeUI(true, likesRemoteCount + likesBase, true);
            try {
                localStorage.setItem(LS_LIKED_KEY, '1');
                localStorage.setItem(LS_LIKES_CACHE, String(likesRemoteCount));
            } catch (_) {}
        });
    }
}


function initColorTabs() {
    document.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-color-tab]');
        if (!tab) return;
        const key = tab.getAttribute('data-color-tab');
        const card = tab.closest('.life-card') || document;
        const tabs = card.querySelectorAll('[data-color-tab]');
        const panels = card.querySelectorAll('[data-color-panel]');

        tabs.forEach((t) => {
            const active = t === tab;
            t.classList.toggle('is-active', active);
            t.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        panels.forEach((p) => {
            const active = p.getAttribute('data-color-panel') === key;
            p.classList.toggle('is-active', active);
        });
    });
}


function initPaletteCopy() {
    function copyText(text, onDone) {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(text).then(onDone).catch(onDone);
        } else {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            } catch (_) {}
            onDone();
        }
    }

    function updateInspectPill(wrap, hex, name, role, copied) {
        if (!wrap) return;
        const pill = wrap.querySelector('.rb-inspect-pill');
        if (!pill) return;
        const dot = pill.querySelector('.rb-tt-dot');
        const hexEl = pill.querySelector('.rb-tt-hex');
        const nameEl = pill.querySelector('.rb-tt-name');
        const actEl = pill.querySelector('.rb-tt-act');
        if (dot) dot.style.background = hex;
        if (hexEl) hexEl.textContent = hex;
        if (nameEl) nameEl.textContent = role ? (name + ' · ' + role) : name;
        if (actEl) actEl.textContent = copied ? 'Copied!' : 'Click to copy';
        pill.classList.toggle('is-copied', Boolean(copied));
    }

    // Hover / keyboard focus inspection for Option A seamless ribbon
    function handleSegFocus(seg) {
        const wrap = seg.closest('.rb-wrap');
        if (!wrap) return;
        const hex = seg.getAttribute('data-copy-hex') || '';
        const name = seg.getAttribute('data-color-name') || '';
        const role = seg.getAttribute('data-color-role') || '';
        wrap.querySelectorAll('.rb-seg.is-active').forEach((el) => {
            if (el !== seg) el.classList.remove('is-active');
        });
        seg.classList.add('is-active');
        updateInspectPill(wrap, hex, name, role, false);
    }

    document.addEventListener('mouseover', (e) => {
        const seg = e.target.closest('.rb-seg[data-copy-hex]');
        if (seg) handleSegFocus(seg);
    });

    document.addEventListener('focusin', (e) => {
        const seg = e.target.closest('.rb-seg[data-copy-hex]');
        if (seg) handleSegFocus(seg);
    });

    document.addEventListener('mouseout', (e) => {
        const wrap = e.target.closest('.rb-wrap');
        if (!wrap) return;
        const related = e.relatedTarget;
        if (related && wrap.contains(related)) return;
        wrap.querySelectorAll('.rb-seg.is-active').forEach((el) => el.classList.remove('is-active'));
    });

    // Click-to-copy for ribbon segment, legacy palette chip, and "Copy Palette" button
    document.addEventListener('click', (e) => {
        const allBtn = e.target.closest('.copy-palette-btn[data-copy-palette]');
        if (allBtn) {
            const payload = allBtn.getAttribute('data-copy-palette');
            const cnt = allBtn.getAttribute('data-count') || '';
            const labelEl = allBtn.querySelector('span');
            if (!payload) return;
            copyText(payload, () => {
                allBtn.classList.add('is-copied');
                if (labelEl) labelEl.textContent = cnt ? ('Copied ' + cnt + ' colors!') : 'Copied!';
                clearTimeout(allBtn._copyTimer);
                allBtn._copyTimer = setTimeout(() => {
                    allBtn.classList.remove('is-copied');
                    if (labelEl) labelEl.textContent = 'Copy Palette';
                }, 1400);
            });
            return;
        }

        const seg = e.target.closest('.rb-seg[data-copy-hex]');
        if (seg) {
            const wrap = seg.closest('.rb-wrap');
            const hex = seg.getAttribute('data-copy-hex');
            const name = seg.getAttribute('data-color-name') || '';
            const role = seg.getAttribute('data-color-role') || '';
            if (!hex) return;
            handleSegFocus(seg);
            copyText(hex, () => {
                updateInspectPill(wrap, hex, name, role, true);
                clearTimeout(wrap._copyTimer);
                wrap._copyTimer = setTimeout(() => {
                    updateInspectPill(wrap, hex, name, role, false);
                }, 1150);
            });
            return;
        }

        const chip = e.target.closest('.palette-chip[data-copy-hex]');
        if (!chip) return;
        const hex = chip.getAttribute('data-copy-hex');
        if (!hex) return;
        const hexEl = chip.querySelector('.palette-chip-hex');
        const origText = hexEl ? hexEl.textContent : hex;
        copyText(hex, () => {
            chip.classList.add('is-copied');
            if (hexEl) hexEl.textContent = 'Copied!';
            setTimeout(() => {
                chip.classList.remove('is-copied');
                if (hexEl) hexEl.textContent = origText;
            }, 1050);
        });
    });
}


window.addEventListener('DOMContentLoaded', () => {
    initLightbox();
    initTravelTabs();
    initColorTabs();
    initPaletteCopy();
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
            initSidebarStats(yml);
        })
        .catch((err) => {
            console.error('config.yml load failed:', err);
            initSidebarStats({});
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
                if (el) {
                    el.innerHTML = html;
                    if (name === 'hobbies') syncSingleRowGalleries();
                }
            })
            .catch((err) => console.error(name + '.md load failed:', err));
    });
});
