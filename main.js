const WHATSAPP_NUMBER = '50686099810';
const PRICE_PER_ITEM = 2500;

function formatColones(amount) {
    return `₡${Math.max(0, Math.round(amount)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}`;
}

function initApp() {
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

    if (!orderModal || !orderForm || !qtyInput || !totalPriceEl) return;

    let lastFocusedElement = null;

    const getFocusableElements = (container) => {
        return Array.from(
            container.querySelectorAll(
                'button:not([disabled]), [href], input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
        ).filter((el) => el.offsetParent !== null);
    };

    const isModalOpen = () => orderModal.classList.contains('active');

    const updatePrice = () => {
        const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
        qtyInput.value = String(qty);
        totalPriceEl.textContent = formatColones(qty * PRICE_PER_ITEM);
    };

    const openModal = (flavor, triggerEl) => {
        lastFocusedElement = triggerEl instanceof HTMLElement ? triggerEl : document.activeElement;
        flavorInput.value = flavor;
        orderModalTitle.textContent = `Cheesecake de ${flavor}`;
        qtyInput.value = '1';
        giftMessage.value = '';
        updatePrice();
        orderModal.classList.add('active');
        orderModal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
        if (qtyPlus instanceof HTMLElement) {
            qtyPlus.focus();
        }
    };

    const closeModal = () => {
        if (!isModalOpen()) return;
        orderModal.classList.remove('active');
        orderModal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('modal-open');
        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus();
            lastFocusedElement = null;
        }
    };

    orderBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const target = e.currentTarget;
            const flavor = target.getAttribute('data-flavor') || 'Fresa';
            openModal(flavor, target);
        });
    });

    if (closeOrderBtn) {
        closeOrderBtn.addEventListener('click', closeModal);
    }

    if (qtyMinus) {
        qtyMinus.addEventListener('click', () => {
            const val = Math.max(1, parseInt(qtyInput.value, 10) || 1);
            if (val > 1) {
                qtyInput.value = String(val - 1);
                updatePrice();
            }
        });
    }

    if (qtyPlus) {
        qtyPlus.addEventListener('click', () => {
            const val = Math.max(1, parseInt(qtyInput.value, 10) || 1);
            qtyInput.value = String(val + 1);
            updatePrice();
        });
    }

    orderForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const flavor = flavorInput.value || 'Fresa';
        const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
        const msg = giftMessage.value.trim();
        const total = formatColones(qty * PRICE_PER_ITEM);

        let text = `¡Hola SweetBliss! Me gustaría ordenar:\n\n🍰 Producto: Cheesecake de ${flavor}\n🔢 Cantidad: ${qty}\n💰 Total estimado: ${total}\n`;
        if (msg) {
            text += `\n🎁 Mensaje de regalo: "${msg}"\n`;
        }

        window.open(
            `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`,
            '_blank',
            'noopener,noreferrer'
        );
        closeModal();
    });

    orderModal.addEventListener('click', (e) => {
        if (e.target === orderModal) {
            closeModal();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (!isModalOpen()) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            closeModal();
            return;
        }
        if (e.key === 'Tab') {
            const focusable = getFocusableElements(orderModal);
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
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
    initApp();
}
