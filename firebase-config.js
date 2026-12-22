// firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  projectId: "soda-punto-y-coma",
  appId: "1:889504353305:web:3fd45d4886304cb8b8ae88",
  storageBucket: "soda-punto-y-coma.firebasestorage.app",
  apiKey: "AIzaSyBG4wt-voHOa2-Bv5z8d-jFZP47ouSpwwc",
  authDomain: "soda-punto-y-coma.firebaseapp.com",
  messagingSenderId: "889504353305"
};

// Inicializar Firebase
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Función para cargar los comentarios aprobados
export async function loadComments() {
    const commentsContainer = document.getElementById('comments-list');
    if (!commentsContainer) return;
    
    try {
        const q = query(collection(db, "comments"), where("status", "==", "aprobado"));
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
            const emptyMsg = document.createElement('p');
            emptyMsg.className = 'comments-empty';
            emptyMsg.textContent = 'No hay reseñas todavía. ¡Sé el primero en dejar una!';
            commentsContainer.replaceChildren(emptyMsg);
            return;
        }

        const fragment = document.createDocumentFragment();
        
        querySnapshot.forEach((doc) => {
            const data = doc.data();
            const card = document.createElement('div');
            card.className = 'comment-card';

            const authorEl = document.createElement('h3');
            authorEl.textContent = (typeof data.author === 'string' && data.author.trim())
                ? data.author.trim()
                : 'Cliente Feliz';

            const textEl = document.createElement('p');
            textEl.textContent = typeof data.text === 'string' ? data.text : '';

            card.append(authorEl, textEl);
            fragment.appendChild(card);
        });

        commentsContainer.replaceChildren(fragment);

    } catch (error) {
        console.error("Error al cargar comentarios: ", error);
        const errorCard = document.createElement('div');
        errorCard.className = 'comment-card comment-card--error';

        const errorTitle = document.createElement('h3');
        errorTitle.textContent = 'Error';

        const errorText = document.createElement('p');
        errorText.textContent = 'Hubo un problema al conectar con la base de datos.';

        errorCard.append(errorTitle, errorText);
        commentsContainer.replaceChildren(errorCard);
    }
}

// Opcional: cargar comentarios al inicio si estamos en index.html
if (document.getElementById('comments-list')) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', loadComments, { once: true });
    } else {
        loadComments();
    }
}
