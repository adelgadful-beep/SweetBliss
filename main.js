import { db } from './firebase-config.js';
import { collection, addDoc, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

function sanitizeWhatsapp(value) {
    return String(value || '').replace(/\D/g, '');
}

function isValidHttpsUrl(value) {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (!trimmed) return false;
    try {
        return new URL(trimmed).protocol === 'https:';
    } catch {
        return false;
    }
}

const initApp = async () => {
    // --- Elements ---
    const video = document.getElementById('bg-video');
    const audio = document.getElementById('bg-audio');
    const volumeBtn = document.getElementById('volume-btn');

    // --- Device & Motion Preferences ---
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobileViewport = window.matchMedia('(max-width: 768px)').matches;
    const hasFinePointer = window.matchMedia('(pointer: fine)').matches;
    const saveData = Boolean(navigator.connection && navigator.connection.saveData);
    
    // --- Dynamic Settings ---
    let whatsappNumber = '50662464128'; // Default
    // Default upbeat audio track (Royalty free)
    const defaultAudioUrl = 'https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3?filename=good-vibes-127577.mp3'; 
    
    try {
        const settingsRef = doc(db, "settings", "contact");
        const settingsSnap = await getDoc(settingsRef);
        if (settingsSnap.exists()) {
            const data = settingsSnap.data();
            const cleanWa = sanitizeWhatsapp(data.whatsapp);
            if (cleanWa.length >= 8 && cleanWa.length <= 15) {
                whatsappNumber = cleanWa;
            }
            audio.src = isValidHttpsUrl(data.audioUrl) ? data.audioUrl.trim() : defaultAudioUrl;
        } else {
            audio.src = defaultAudioUrl;
        }
    } catch (e) {
        console.log("Usando ajustes por defecto.");
        audio.src = defaultAudioUrl;
    }

    // --- Audio Control (Runs after fetching settings) ---
    audio.volume = 0.5;
    let audioPlaying = false;

    const updateVolumeUI = (playing) => {
        audioPlaying = playing;
        volumeBtn.textContent = playing ? '🔊' : '🔇';
        const label = playing ? 'Silenciar audio' : 'Reproducir audio';
        volumeBtn.title = label;
        volumeBtn.setAttribute('aria-label', label);
        volumeBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    };

    const tryPlayAudio = async () => {
        if (audioPlaying) return;
        try {
            await audio.play();
            updateVolumeUI(true);
        } catch (err) {
            // Autoplay prevented by browser
            updateVolumeUI(false);
        }
    };

    tryPlayAudio();
    
    // Fallback: play on first interaction if blocked
    document.body.addEventListener('click', () => {
        if (!audioPlaying) tryPlayAudio();
    }, { once: true });

    volumeBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (audio.paused || !audioPlaying) {
            try {
                await audio.play();
                updateVolumeUI(true);
            } catch (err) {
                updateVolumeUI(false);
            }
        } else {
            audio.pause();
            updateVolumeUI(false);
        }
    });

    // --- Video Conditional Load & Passive Scroll Sync ---
    if (video && !prefersReducedMotion && !isMobileViewport && !saveData) {
        let scrollSyncAttached = false;
        let ticking = false;

        const syncVideoToScroll = () => {
            if (!ticking) {
                window.requestAnimationFrame(() => {
                    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
                    if (maxScroll > 0 && video.duration && !Number.isNaN(video.duration)) {
                        const rawPercent = window.scrollY / maxScroll;
                        const scrollPercentage = Math.min(Math.max(rawPercent, 0), 1);
                        const targetTime = video.duration * scrollPercentage;
                        video.currentTime = Math.min(Math.max(targetTime, 0), Math.max(video.duration - 0.1, 0));
                    }
                    ticking = false;
                });
                ticking = true;
            }
        };

        const attachScrollSync = () => {
            if (scrollSyncAttached) return;
            scrollSyncAttached = true;
            window.addEventListener('scroll', syncVideoToScroll, { passive: true });
        };

        video.addEventListener('loadedmetadata', attachScrollSync, { once: true });
        if (video.dataset.src && !video.getAttribute('src')) {
            video.src = video.dataset.src;
            video.load();
        }
        if (video.readyState >= 1) {
            attachScrollSync();
        }
    }

    // --- Intersection Observer for Elastic Animations ---
    const animatedElements = document.querySelectorAll('[data-animate]');
    if (prefersReducedMotion) {
        animatedElements.forEach(el => el.classList.add('visible'));
    } else {
        const observerOptions = { root: null, rootMargin: '0px', threshold: 0.2 };
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                }
            });
        }, observerOptions);
        animatedElements.forEach(el => observer.observe(el));
    }

    // --- Accessible Modal Helpers ---
    let activeModal = null;
    let lastFocusedElement = null;
    let reviewCloseTimer = null;

    const getFocusableElements = (container) => {
        return Array.from(
            container.querySelectorAll(
                'button:not([disabled]), [href], input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
        ).filter(el => el.offsetParent !== null);
    };

    const openModal = (modal, focusTarget) => {
        lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        activeModal = modal;
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        if (focusTarget instanceof HTMLElement) {
            focusTarget.focus();
        } else {
            const focusable = getFocusableElements(modal);
            if (focusable.length > 0) focusable[0].focus();
        }
    };

    const closeModal = (modal) => {
        if (!modal) return;
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
        if (modal === reviewModal && reviewCloseTimer) {
            clearTimeout(reviewCloseTimer);
            reviewCloseTimer = null;
        }
        if (activeModal === modal) {
            activeModal = null;
        }
        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus();
            lastFocusedElement = null;
        }
    };

    document.addEventListener('keydown', (e) => {
        if (!activeModal) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            closeModal(activeModal);
            return;
        }
        if (e.key === 'Tab') {
            const focusable = getFocusableElements(activeModal);
            if (focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });

    // --- Order Modal Logic ---
    const orderModal = document.getElementById('order-modal');
    const closeOrderBtn = document.getElementById('close-order-modal');
    const orderBtns = document.querySelectorAll('.order-btn');
    
    const qtyInput = document.getElementById('quantity');
    const qtyMinus = document.getElementById('qty-minus');
    const qtyPlus = document.getElementById('qty-plus');
    const totalPriceEl = document.getElementById('total-price');
    const flavorInput = document.getElementById('flavor-input');
    const orderModalTitle = document.getElementById('modal-title');
    const orderForm = document.getElementById('order-form');
    const giftMessage = document.getElementById('gift-message');
    
    const PRICE_PER_ITEM = 2500;
    
    const updatePrice = () => {
        const qty = parseInt(qtyInput.value, 10) || 1;
        totalPriceEl.textContent = `₡${qty * PRICE_PER_ITEM}`;
    };
    
    orderBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const flavor = e.currentTarget.getAttribute('data-flavor');
            flavorInput.value = flavor;
            orderModalTitle.textContent = `Ordenar Cheesecake de ${flavor}`;
            qtyInput.value = 1;
            giftMessage.value = '';
            updatePrice();
            openModal(orderModal, qtyPlus);
        });
    });
    
    closeOrderBtn.addEventListener('click', () => closeModal(orderModal));
    
    qtyMinus.addEventListener('click', () => {
        const val = parseInt(qtyInput.value, 10) || 1;
        if (val > 1) { qtyInput.value = val - 1; updatePrice(); }
    });
    
    qtyPlus.addEventListener('click', () => {
        const val = parseInt(qtyInput.value, 10) || 1;
        qtyInput.value = val + 1; updatePrice();
    });
    
    orderForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const flavor = flavorInput.value;
        const qty = parseInt(qtyInput.value, 10) || 1;
        const msg = giftMessage.value.trim();
        const total = qty * PRICE_PER_ITEM;
        
        let text = `¡Hola SweetBliss! Me gustaría ordenar:\n\n🍰 Producto: Cheesecake de ${flavor}\n🔢 Cantidad: ${qty}\n💰 Total: ₡${total}\n`;
        if (msg) text += `\n🎁 Mensaje de Regalo: "${msg}"\n`;
        
        const safeWa = sanitizeWhatsapp(whatsappNumber) || '50662464128';
        window.open(`https://wa.me/${safeWa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
        closeModal(orderModal);
    });

    // --- Review Modal Logic ---
    const reviewModal = document.getElementById('review-modal');
    const closeReviewBtn = document.getElementById('close-review-modal');
    const leaveReviewBtn = document.getElementById('leave-review-btn');
    const reviewForm = document.getElementById('review-form');
    const reviewFeedback = document.getElementById('review-feedback');
    const submitReviewBtn = document.getElementById('submit-review-btn');
    const reviewNameInput = document.getElementById('review-name');

    leaveReviewBtn.addEventListener('click', () => {
        reviewForm.reset();
        reviewFeedback.classList.remove('is-visible', 'is-success', 'is-error');
        reviewFeedback.textContent = '';
        submitReviewBtn.disabled = false;
        openModal(reviewModal, reviewNameInput);
    });

    closeReviewBtn.addEventListener('click', () => closeModal(reviewModal));

    reviewForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = reviewNameInput.value.trim();
        const text = document.getElementById('review-text').value.trim();

        if (!name || !text) {
            reviewFeedback.classList.remove('is-success');
            reviewFeedback.classList.add('is-visible', 'is-error');
            reviewFeedback.textContent = 'Por favor completa tu nombre y comentario.';
            return;
        }

        submitReviewBtn.disabled = true;
        reviewFeedback.classList.remove('is-success', 'is-error');
        reviewFeedback.classList.add('is-visible');
        reviewFeedback.textContent = 'Enviando...';

        try {
            await addDoc(collection(db, "comments"), {
                author: name,
                text: text,
                status: "pendiente",
                createdAt: new Date()
            });
            reviewFeedback.classList.remove('is-error');
            reviewFeedback.classList.add('is-visible', 'is-success');
            reviewFeedback.textContent = '¡Gracias! Tu reseña ha sido enviada para aprobación.';
            reviewCloseTimer = setTimeout(() => {
                closeModal(reviewModal);
            }, 3000);
        } catch (error) {
            console.error(error);
            reviewFeedback.classList.remove('is-success');
            reviewFeedback.classList.add('is-visible', 'is-error');
            reviewFeedback.textContent = 'Error: No se pudo enviar. Revisa las reglas de seguridad de Firestore.';
            submitReviewBtn.disabled = false;
        }
    });

    // Close Modals on outside click
    window.addEventListener('click', (e) => {
        if (e.target === orderModal) closeModal(orderModal);
        if (e.target === reviewModal) closeModal(reviewModal);
    });

    // --- Floating Parallax Particles ---
    const overlay = document.getElementById('parallax-overlay');
    if (overlay && !prefersReducedMotion) {
        const particleTypes = ['✨', '✦', '💫'];
        const particleCount = isMobileViewport ? 8 : 20;
        for (let i = 0; i < particleCount; i++) {
            const p = document.createElement('div');
            p.className = 'particle';
            p.textContent = particleTypes[Math.floor(Math.random() * particleTypes.length)];
            p.style.top = `${Math.random() * 100}vh`;
            p.style.animationDuration = `${15 + Math.random() * 30}s`;
            p.style.animationDelay = `-${Math.random() * 20}s`;
            overlay.appendChild(p);
        }
    }

    // --- On-Demand 3D Mouse Parallax on Cheesecakes (fine pointer only) ---
    if (hasFinePointer && !prefersReducedMotion) {
        const parallaxImages = document.querySelectorAll('.parallax-img');
        let mouseX = window.innerWidth / 2;
        let mouseY = window.innerHeight / 2;
        let parallaxRafId = null;

        const renderParallax = () => {
            parallaxRafId = null;
            const vw = window.innerWidth || 1;
            const vh = window.innerHeight || 1;

            parallaxImages.forEach(img => {
                const rect = img.getBoundingClientRect();
                if (rect.bottom < 0 || rect.top > vh) return;

                const centerX = rect.left + rect.width / 2;
                const centerY = rect.top + rect.height / 2;
                const deltaX = (mouseX - centerX) / vw;
                const deltaY = (mouseY - centerY) / vh;
                const rotateX = -deltaY * 20;
                const rotateY = deltaX * 20;

                img.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translate3d(${deltaX * 30}px, ${deltaY * 30}px, 20px)`;
            });
        };

        const scheduleParallax = (x, y) => {
            mouseX = x;
            mouseY = y;
            if (parallaxRafId === null) {
                parallaxRafId = window.requestAnimationFrame(renderParallax);
            }
        };

        document.addEventListener('mousemove', (e) => {
            scheduleParallax(e.clientX, e.clientY);
        }, { passive: true });

        document.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                scheduleParallax(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        document.documentElement.addEventListener('mouseleave', () => {
            if (parallaxRafId !== null) {
                window.cancelAnimationFrame(parallaxRafId);
                parallaxRafId = null;
            }
            parallaxImages.forEach(img => {
                img.style.transform = '';
            });
        });
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
    initApp();
}
