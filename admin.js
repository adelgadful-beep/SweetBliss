import { app, db } from './firebase-config.js';
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { collection, query, orderBy, onSnapshot, doc, updateDoc, deleteDoc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const auth = getAuth(app);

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

function normalizeStatus(status) {
    if (status === 'pendiente' || status === 'aprobado') return status;
    return 'desconocido';
}

document.addEventListener('DOMContentLoaded', () => {
    const loginSection = document.getElementById('login-section');
    const dashboardSection = document.getElementById('dashboard-section');
    const loginForm = document.getElementById('login-form');
    const logoutBtn = document.getElementById('logout-btn');
    const loginError = document.getElementById('login-error');
    const tbody = document.getElementById('comments-tbody');
    
    const settingWa = document.getElementById('setting-wa');
    const settingAudio = document.getElementById('setting-audio');
    const settingsForm = document.getElementById('settings-form');
    const settingsMsg = document.getElementById('settings-msg');

    // Auth state observer
    onAuthStateChanged(auth, (user) => {
        if (user) {
            loginSection.classList.add('hidden');
            dashboardSection.classList.remove('hidden');
            loadDashboard();
        } else {
            loginSection.classList.remove('hidden');
            dashboardSection.classList.add('hidden');
        }
    });

    // Login
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('admin-email').value;
        const pass = document.getElementById('admin-pass').value;
        try {
            await signInWithEmailAndPassword(auth, email, pass);
            loginError.classList.remove('is-visible');
            loginError.textContent = '';
        } catch (error) {
            loginError.textContent = "Acceso denegado: Credenciales incorrectas o Auth no habilitado en Firebase.";
            loginError.classList.add('is-visible');
            console.error(error);
        }
    });

    // Logout
    logoutBtn.addEventListener('click', () => signOut(auth));

    // Dashboard Data
    let unsubscribeComments = null;

    function loadDashboard() {
        // Load Settings (WhatsApp & Audio)
        const settingsRef = doc(db, "settings", "contact");
        getDoc(settingsRef).then((snap) => {
            if (snap.exists()) {
                const data = snap.data();
                const cleanWa = sanitizeWhatsapp(data.whatsapp);
                settingWa.value = cleanWa || '50662464128';
                settingAudio.value = isValidHttpsUrl(data.audioUrl) ? data.audioUrl.trim() : '';
            } else {
                settingWa.value = '50662464128'; // El número solicitado como fallback
                settingAudio.value = '';
            }
        });

        // Load Comments (Realtime)
        const q = query(collection(db, "comments"), orderBy("createdAt", "desc"));
        
        if (unsubscribeComments) unsubscribeComments(); // cleanup old listener if any

        unsubscribeComments = onSnapshot(q, (snapshot) => {
            tbody.replaceChildren();
            if (snapshot.empty) {
                const emptyRow = document.createElement('tr');
                const emptyCell = document.createElement('td');
                emptyCell.colSpan = 5;
                emptyCell.textContent = 'No hay comentarios en la base de datos.';
                emptyRow.appendChild(emptyCell);
                tbody.appendChild(emptyRow);
                return;
            }

            const fragment = document.createDocumentFragment();

            snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                const id = docSnap.id;
                let dateStr = 'N/A';
                if (data.createdAt && typeof data.createdAt.toDate === 'function') {
                    dateStr = data.createdAt.toDate().toLocaleDateString();
                } else if (data.createdAt) {
                    dateStr = new Date(data.createdAt).toLocaleDateString();
                }

                const safeStatus = normalizeStatus(data.status);

                const tr = document.createElement('tr');

                const dateTd = document.createElement('td');
                dateTd.textContent = dateStr;

                const authorTd = document.createElement('td');
                authorTd.textContent = (typeof data.author === 'string' && data.author.trim())
                    ? data.author.trim()
                    : 'Anon';

                const textTd = document.createElement('td');
                textTd.textContent = typeof data.text === 'string' ? data.text : '';

                const statusTd = document.createElement('td');
                const statusBadge = document.createElement('span');
                statusBadge.className = `status-badge status-${safeStatus}`;
                statusBadge.textContent = safeStatus;
                statusTd.appendChild(statusBadge);

                const actionsTd = document.createElement('td');
                if (safeStatus === 'pendiente') {
                    const approveBtn = document.createElement('button');
                    approveBtn.type = 'button';
                    approveBtn.className = 'action-btn btn-approve';
                    approveBtn.textContent = 'Aprobar';
                    approveBtn.addEventListener('click', async () => {
                        try {
                            await updateDoc(doc(db, "comments", id), { status: "aprobado" });
                        } catch (err) {
                            alert("Error al aprobar: " + err.message);
                        }
                    });
                    actionsTd.appendChild(approveBtn);
                }

                const deleteBtn = document.createElement('button');
                deleteBtn.type = 'button';
                deleteBtn.className = 'action-btn btn-delete';
                deleteBtn.textContent = 'Eliminar';
                deleteBtn.addEventListener('click', async () => {
                    if (confirm("¿Seguro que quieres eliminar este comentario permanentemente?")) {
                        try {
                            await deleteDoc(doc(db, "comments", id));
                        } catch (err) {
                            alert("Error al eliminar: " + err.message);
                        }
                    }
                });
                actionsTd.appendChild(deleteBtn);

                tr.append(dateTd, authorTd, textTd, statusTd, actionsTd);
                fragment.appendChild(tr);
            });

            tbody.appendChild(fragment);
        }, (error) => {
            console.error("Error fetching comments:", error);
            tbody.replaceChildren();
            const errRow = document.createElement('tr');
            const errCell = document.createElement('td');
            errCell.colSpan = 5;
            errCell.className = 'admin-error-cell';
            errCell.textContent = 'Error de permisos. Asegúrate de que las reglas de Firestore permiten lectura/escritura.';
            errRow.appendChild(errCell);
            tbody.appendChild(errRow);
        });
    }

    // Save Settings
    settingsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const wa = sanitizeWhatsapp(settingWa.value);
        if (wa.length < 8 || wa.length > 15) {
            settingsMsg.classList.remove('is-success');
            settingsMsg.classList.add('is-error');
            settingsMsg.textContent = 'Número de WhatsApp inválido (usa solo dígitos con código de país).';
            return;
        }

        const audioUrl = settingAudio.value.trim();
        if (audioUrl && !isValidHttpsUrl(audioUrl)) {
            settingsMsg.classList.remove('is-success');
            settingsMsg.classList.add('is-error');
            settingsMsg.textContent = 'La URL de audio debe iniciar con https://';
            return;
        }

        settingWa.value = wa;

        try {
            await setDoc(doc(db, "settings", "contact"), { whatsapp: wa, audioUrl: audioUrl }, { merge: true });
            settingsMsg.classList.remove('is-error');
            settingsMsg.classList.add('is-success');
            settingsMsg.textContent = "Guardado correctamente.";
            setTimeout(() => {
                settingsMsg.textContent = "";
                settingsMsg.classList.remove('is-success', 'is-error');
            }, 3000);
        } catch(err) {
            settingsMsg.classList.remove('is-success');
            settingsMsg.classList.add('is-error');
            settingsMsg.textContent = "Error al guardar.";
            console.error(err);
        }
    });
});
