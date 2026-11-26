/**
 * ====================================================================
 * CONFIGURACIÓN DE LAS PIÑATAS Y SISTEMA DE VOTACIÓN
 * ====================================================================
 * Puedes personalizar los nombres, creadores, descripciones y rutas
 * de las fotos de cada una de las 4 piñatas aquí mismo.
 */

const PINATAS_DATA = [
  {
    id: 1,
    title: "Piñata #1: Estrella de Picos",
    author: "Diseño Tradicional Mexicano",
    description: "Colorida estrella artesanal con 7 picos tradicionales, hecha con capas de papel crepé brillante y papel picado.",
    image: "img/pinata1.svg"
  },
  {
    id: 2,
    title: "Piñata #2: Burrito Festivo",
    author: "Creatividad y Alegría",
    description: "Simpático burrito multicolor decorado al estilo clásico de fiesta, con orejitas vivas y cola de flecos largos.",
    image: "img/pinata2.svg"
  },
  {
    id: 3,
    title: "Piñata #3: Flor de Primavera",
    author: "Inspiración Floral",
    description: "Hermoso diseño radial en forma de flor y sol festivo, combinando tonos rosas, violetas, amarillos y turquesa.",
    image: "img/pinata3.svg"
  },
  {
    id: 4,
    title: "Piñata #4: Campana de Gala",
    author: "Elegancia y Tradición",
    description: "Campana dorada resplandeciente con detalles en rojo carmesí, verde esmeralda y borlas artesanales colgantes.",
    image: "img/pinata4.svg"
  }
];

/**
 * CONFIGURACIÓN DE CONEXIÓN:
 * 
 * Si deseas que los votos se compartan en TIEMPO REAL entre todos los celulares y
 * computadoras a través de GitHub Pages sin costo:
 * 1. Crea una base de datos gratuita en Firebase Realtime Database (o Supabase / MockAPI / CountAPI).
 * 2. Pega la URL aquí (ej: "https://concurso-pinatas-default-rtdb.firebaseio.com/votos.json").
 * Si dejas FIREBASE_URL vacío (""), el sistema funcionará automáticamente en modo local con LocalStorage.
 */
const CONFIG = {
  FIREBASE_URL: "", // Opcional: URL REST de Firebase para sincronizar entre diferentes dispositivos
  ALLOW_MULTIPLE_VOTES: true, // true = Voto libre ilimitado | false = Solo un voto por dispositivo
  ADMIN_PIN: "1234" // Clave para reiniciar el conteo de votos en el panel
};

// Estado en memoria de los votos
let votes = {
  1: 0,
  2: 0,
  3: 0,
  4: 0
};

// ====================================================================
// INICIALIZACIÓN
// ====================================================================

document.addEventListener("DOMContentLoaded", () => {
  renderPinatasGrid();
  loadVotes();
  setupEventListeners();

  // Si hay URL de Firebase, sincronizar periódicamente cada 4 segundos
  if (CONFIG.FIREBASE_URL) {
    setInterval(fetchRemoteVotes, 4000);
  }
});

// ====================================================================
// RENDERIZADO DEL GRID DE TARJETAS
// ====================================================================

function renderPinatasGrid() {
  const grid = document.getElementById("pinatasGrid");
  grid.innerHTML = "";

  PINATAS_DATA.forEach((pinata) => {
    const card = document.createElement("div");
    card.className = "pinata-card";
    card.id = `card-${pinata.id}`;

    card.innerHTML = `
      <div class="leader-badge" id="badge-${pinata.id}" style="display: none;">
        👑 En Primer Lugar
      </div>

      <div class="card-media" onclick="openModal(${pinata.id})">
        <img src="${pinata.image}" alt="${pinata.title}" loading="lazy" id="img-${pinata.id}">
        <div class="zoom-overlay">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            <line x1="11" y1="8" x2="11" y2="14"></line>
            <line x1="8" y1="11" x2="14" y2="11"></line>
          </svg>
          Ampliar
        </div>
      </div>

      <div class="card-body">
        <div class="card-number">Opción #${pinata.id}</div>
        <h2 class="card-title">${pinata.title}</h2>
        <div class="card-author">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
          ${pinata.author}
        </div>
        <p class="card-description">${pinata.description}</p>

        <div class="vote-progress-wrapper">
          <div class="vote-stats">
            <span class="vote-count" id="count-${pinata.id}">0 votos</span>
            <span class="vote-percentage" id="percent-${pinata.id}">0%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="bar-${pinata.id}"></div>
          </div>
        </div>

        <button class="btn-vote" onclick="castVote(${pinata.id})">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
          </svg>
          ¡Votar por esta Piñata!
        </button>
      </div>
    `;

    grid.appendChild(card);
  });
}

// ====================================================================
// GESTIÓN DE VOTOS (CARGA Y ALMACENAMIENTO)
// ====================================================================

function loadVotes() {
  if (CONFIG.FIREBASE_URL) {
    fetchRemoteVotes();
  } else {
    // Almacenamiento local en navegador
    const stored = localStorage.getItem("pinata_votes");
    if (stored) {
      try {
        votes = JSON.parse(stored);
      } catch (e) {
        console.error("Error parseando votos locales", e);
      }
    }
    updateUI();
  }
}

function saveVotes() {
  localStorage.setItem("pinata_votes", JSON.stringify(votes));
  updateUI();

  if (CONFIG.FIREBASE_URL) {
    fetch(CONFIG.FIREBASE_URL, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(votes)
    }).catch(err => console.error("Error al sincronizar con Firebase:", err));
  }
}

async function fetchRemoteVotes() {
  try {
    const res = await fetch(CONFIG.FIREBASE_URL);
    if (res.ok) {
      const data = await res.json();
      if (data) {
        votes = {
          1: data[1] || 0,
          2: data[2] || 0,
          3: data[3] || 0,
          4: data[4] || 0
        };
        localStorage.setItem("pinata_votes", JSON.stringify(votes));
        updateUI();
      }
    }
  } catch (err) {
    console.error("No se pudo obtener datos remotos:", err);
  }
}

// ====================================================================
// EMITIR UN VOTO
// ====================================================================

function castVote(pinataId) {
  // Verificación de voto único si se desactivara el voto libre
  if (!CONFIG.ALLOW_MULTIPLE_VOTES) {
    const hasVoted = localStorage.getItem("pinata_has_voted");
    if (hasVoted) {
      showToast("Ya has emitido tu voto anteriormente.", "info");
      return;
    }
  }

  // Incrementar voto
  votes[pinataId] = (votes[pinataId] || 0) + 1;
  saveVotes();

  if (!CONFIG.ALLOW_MULTIPLE_VOTES) {
    localStorage.setItem("pinata_has_voted", "true");
  }

  // Efecto visual de pulso en la tarjeta
  const card = document.getElementById(`card-${pinataId}`);
  if (card) {
    card.classList.remove("card-voted-pulse");
    void card.offsetWidth; // Reiniciar animación
    card.classList.add("card-voted-pulse");
  }

  // Lanzar explosión de confeti festivo
  triggerConfetti();

  const selectedPinata = PINATAS_DATA.find(p => p.id === pinataId);
  showToast(`¡Tu voto por "${selectedPinata.title}" ha sido registrado! 🎉`);
}

// ====================================================================
// ACTUALIZACIÓN DE INTERFAZ Y ESTADÍSTICAS
// ====================================================================

function updateUI() {
  const total = Object.values(votes).reduce((sum, v) => sum + v, 0);

  // Total global en encabezado
  const totalEl = document.getElementById("totalVotesGlobal");
  if (totalEl) totalEl.textContent = total;

  // Determinar el líder o líderes actuales
  let maxVotes = 0;
  for (let id in votes) {
    if (votes[id] > maxVotes) maxVotes = votes[id];
  }

  // Actualizar tarjetas individuales
  PINATAS_DATA.forEach(p => {
    const count = votes[p.id] || 0;
    const percent = total > 0 ? Math.round((count / total) * 100) : 0;

    const countEl = document.getElementById(`count-${p.id}`);
    const percentEl = document.getElementById(`percent-${p.id}`);
    const barEl = document.getElementById(`bar-${p.id}`);
    const cardEl = document.getElementById(`card-${p.id}`);
    const badgeEl = document.getElementById(`badge-${p.id}`);

    if (countEl) countEl.textContent = `${count} ${count === 1 ? 'voto' : 'votos'}`;
    if (percentEl) percentEl.textContent = `${percent}%`;
    if (barEl) barEl.style.width = `${percent}%`;

    // Resaltar líder actual si hay votos
    const isLeader = maxVotes > 0 && count === maxVotes;
    if (cardEl) {
      if (isLeader) cardEl.classList.add("leader");
      else cardEl.classList.remove("leader");
    }
    if (badgeEl) {
      badgeEl.style.display = isLeader ? "flex" : "none";
    }
  });

  // Actualizar Podio / Clasificación
  updatePodium(total);
}

function updatePodium(total) {
  const podiumContainer = document.getElementById("podiumList");
  if (!podiumContainer) return;

  // Ordenar piñatas de mayor a menor votos
  const sorted = [...PINATAS_DATA].sort((a, b) => {
    return (votes[b.id] || 0) - (votes[a.id] || 0);
  });

  podiumContainer.innerHTML = "";

  sorted.forEach((pinata, index) => {
    const rank = index + 1;
    const count = votes[pinata.id] || 0;
    const percent = total > 0 ? Math.round((count / total) * 100) : 0;

    const item = document.createElement("div");
    item.className = "podium-item";

    const medals = ["🥇", "🥈", "🥉", "4°"];

    item.innerHTML = `
      <div class="podium-rank rank-${rank}">${medals[index]}</div>
      <div class="podium-info">
        <div class="podium-title">${pinata.title}</div>
        <div class="podium-track">
          <div class="podium-bar" style="width: ${percent}%;"></div>
        </div>
      </div>
      <div class="podium-votes">
        ${count} <small>${percent}%</small>
      </div>
    `;

    podiumContainer.appendChild(item);
  });
}

// ====================================================================
// EFECTOS VISUALES (CONFETI)
// ====================================================================

function triggerConfetti() {
  if (typeof confetti === "function") {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.7 },
      colors: ['#e11d48', '#f59e0b', '#0284c7', '#10b981', '#9333ea', '#ec4899']
    });
  }
}

// ====================================================================
// MODAL DE ZOOM DE FOTOS
// ====================================================================

function openModal(pinataId) {
  const pinata = PINATAS_DATA.find(p => p.id === pinataId);
  if (!pinata) return;

  const modal = document.getElementById("imageModal");
  const modalImg = document.getElementById("modalImg");
  const modalTitle = document.getElementById("modalTitle");
  const modalDesc = document.getElementById("modalDesc");

  modalImg.src = pinata.image;
  modalTitle.textContent = pinata.title;
  modalDesc.textContent = pinata.description;

  modal.classList.add("active");
}

function closeModal() {
  const modal = document.getElementById("imageModal");
  modal.classList.remove("active");
}

function setupEventListeners() {
  const modal = document.getElementById("imageModal");
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
}

// ====================================================================
// TOAST NOTIFICACIONES
// ====================================================================

function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `
    <span>${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ====================================================================
// FUNCIONES DE ADMINISTRACIÓN
// ====================================================================

function resetVotes() {
  const pin = prompt("Ingresa el PIN de administrador para reiniciar el conteo:");
  if (pin === CONFIG.ADMIN_PIN) {
    if (confirm("¿Estás seguro de que deseas poner el conteo de todos los votos en CERO (0)?")) {
      votes = { 1: 0, 2: 0, 3: 0, 4: 0 };
      localStorage.removeItem("pinata_has_voted");
      saveVotes();
      showToast("Se han reiniciado los votos exitosamente.");
    }
  } else if (pin !== null) {
    alert("PIN incorrecto.");
  }
}

function exportResults() {
  const total = Object.values(votes).reduce((sum, v) => sum + v, 0);
  let csv = "ID,Nombre,Autor,Votos,Porcentaje\n";

  PINATAS_DATA.forEach(p => {
    const count = votes[p.id] || 0;
    const percent = total > 0 ? Math.round((count / total) * 100) : 0;
    csv += `"${p.id}","${p.title}","${p.author}",${count},"${percent}%"\n`;
  });

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `resultados_votacion_pinatas_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
