/**
 * ====================================================================
 * CONFIGURACIÓN DE LAS PIÑATAS Y SISTEMA DE VOTACIÓN
 * ====================================================================
 */

const PINATAS_DATA = [
  {
    id: 1,
    title: "Piñata de Preescolar",
    author: "Nivel Preescolar",
    description: "Creatividad, alegría y entusiasmo de los más pequeños en esta hermosa piñata navideña inspirada en Ralph el demoledor.",
    image: "img/pinata1.jpg"
  },
  {
    id: 2,
    title: "Piñata de Primaria",
    author: "Nivel Primaria",
    description: "Gran trabajo en equipo, colorido y espíritu navideño plasmado por los alumnos de primaria.",
    image: "img/pinata2.jpg"
  },
  {
    id: 3,
    title: "Piñata de Secundaria",
    author: "Nivel Secundaria",
    description: "Diseño detallado, destreza artística e ingenio festivo representativo del nivel secundaria.",
    image: "img/pinata3.jpg"
  },
  {
    id: 4,
    title: "Piñata de Preparatoria",
    author: "Nivel Preparatoria",
    image: "img/pinata4.svg",
    // Este nivel no entregó piñata: se bloquea el voto y se muestra una leyenda
    disabled: true,
    notice: "No presentó piñata"
  }
];

/**
 * ====================================================================
 * CONFIGURACIÓN DE SUPABASE Y BLOQUEO DE DISPOSITIVO
 * ====================================================================
 */
function getClosingDate() {
  const now = new Date();
  // 17 de Diciembre a las 9:30:00 (mes 11 = Diciembre en JS)
  let target = new Date(now.getFullYear(), 11, 17, 9, 30, 0);
  
  // Si la fecha ya pasó este año, toma el próximo año por seguridad
  if (target - now < -86400000 * 30) {
    target = new Date(now.getFullYear() + 1, 11, 17, 9, 30, 0);
  }
  return target;
}

const CONFIG = {
  SUPABASE_URL: "https://ctupldpsqwsoelwmdnyz.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_8QeR1Hdn1P1tC9zAD2EIRA_FVndZuVy",
  ALLOW_MULTIPLE_VOTES: false, // FALSE = Bloquea para que solo se pueda votar 1 VEZ por dispositivo
  ADMIN_PIN: "1234",      // Clave para reiniciar el conteo en el panel
  CLOSING_DATE: getClosingDate() // Cierre oficial: 17 de diciembre, 9:30 AM
};

// Variable para saber si la votación ya concluyó
let isVotingClosed = false;

// Cliente de Supabase
let supabaseClient = null;

// Estado en memoria de los votos
let votes = {
  1: 0,
  2: 0,
  3: 0,
  4: 0
};

// ====================================================================
// IDENTIDAD ESTABLE DEL DISPOSITIVO (HUELLA DEL NAVEGADOR)
// ====================================================================
// El token NO se guarda en localStorage ni en cookies: se calcula a partir
// de datos del navegador que no están almacenados y por lo tanto no se
// pueden borrar. Así, aunque el usuario limpie la caché o los datos del
// sitio, el servidor seguirá reconociendo que ese dispositivo ya votó.

function hash64(text) {
  // Hash FNV-1a con dos semillas distintas -> 64 bits (menos colisiones)
  function fnv(str, seed) {
    let h = seed >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  }
  return fnv(text, 0x811c9dc5) + fnv(text, 0x01000193);
}

function getDeviceFingerprint() {
  try {
    const scr = window.screen || {};
    // Lados ordenados: girar el celular no debe cambiar la huella
    const largo = Math.max(scr.width || 0, scr.height || 0);
    const corto = Math.min(scr.width || 0, scr.height || 0);

    const partes = [
      navigator.userAgent || "",
      navigator.language || "",
      (navigator.languages || []).join(","),
      navigator.platform || "",
      largo + "x" + corto + "x" + (scr.colorDepth || 0),
      (scr.availWidth || 0) + "x" + (scr.availHeight || 0),
      (Intl.DateTimeFormat().resolvedOptions().timeZone) || "",
      navigator.hardwareConcurrency || 0,
      navigator.deviceMemory || 0,
      navigator.maxTouchPoints || 0
    ];

    // Tarjeta gráfica: muy estable y distinta entre equipos
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (gl) {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      if (ext) {
        partes.push(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "");
        partes.push(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) || "");
      }
    }

    return "fp_" + hash64(partes.join("||"));
  } catch (e) {
    // Respaldo: si la huella no se puede calcular, usa un token guardado
    let token = localStorage.getItem("pinata_device_token");
    if (!token) {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      token = "dev_" + Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem("pinata_device_token", token);
    }
    return token;
  }
}

// Identificador único de dispositivo (Voter Token)
let deviceVoterToken = getDeviceFingerprint();

// ====================================================================
// INICIALIZACIÓN
// ====================================================================

document.addEventListener("DOMContentLoaded", () => {
  renderPinatasGrid();
  initSupabase();
  loadVotes();
  initCountdown();
  applyVotingLockUI();
  setupEventListeners();
  initSnowfall();
});

// ====================================================================
// TEMPORIZADOR DE CUENTA REGRESIVA (Cierre: 17 Dic 9:30 AM)
// ====================================================================

function initCountdown() {
  updateCountdown();
  setInterval(updateCountdown, 1000);
}

function updateCountdown() {
  const now = new Date();
  const closing = CONFIG.CLOSING_DATE || getClosingDate();
  const diff = closing - now;

  const gridEl = document.getElementById("countdownGrid");
  const bannerEl = document.getElementById("countdownClosedBanner");

  if (diff <= 0) {
    isVotingClosed = true;
    if (gridEl) gridEl.style.display = "none";
    if (bannerEl) bannerEl.style.display = "block";
    applyVotingLockUI();
    return;
  }

  isVotingClosed = false;
  if (gridEl) gridEl.style.display = "grid";
  if (bannerEl) bannerEl.style.display = "none";

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  const elDays = document.getElementById("cdDays");
  const elHours = document.getElementById("cdHours");
  const elMin = document.getElementById("cdMinutes");
  const elSec = document.getElementById("cdSeconds");

  if (elDays) elDays.textContent = String(days).padStart(2, "0");
  if (elHours) elHours.textContent = String(hours).padStart(2, "0");
  if (elMin) elMin.textContent = String(minutes).padStart(2, "0");
  if (elSec) elSec.textContent = String(seconds).padStart(2, "0");
}

function initSupabase() {
  if (CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY && window.supabase) {
    try {
      supabaseClient = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
      console.log("Conectado a Supabase exitosamente.");
      subscribeToRealtime();
    } catch (e) {
      console.error("Error al inicializar cliente de Supabase:", e);
    }
  }
}

// ====================================================================
// RENDERIZADO DEL GRID DE TARJETAS
// ====================================================================

function renderPinatasGrid() {
  const grid = document.getElementById("pinatasGrid");
  grid.innerHTML = "";

  PINATAS_DATA.forEach((pinata) => {
    const isDisabled = !!pinata.disabled;

    const card = document.createElement("div");
    card.className = isDisabled ? "pinata-card unavailable" : "pinata-card";
    card.id = `card-${pinata.id}`;

    // Leyenda informativa para los niveles que no entregaron piñata
    const noticeBadge = isDisabled ? `
        <div class="notice-badge">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line>
          </svg>
          <span>${pinata.notice}</span>
        </div>` : "";

    // Botón de voto: deshabilitado cuando el nivel no participa
    const voteButton = isDisabled ? `
        <button class="btn-vote" id="btnVote-${pinata.id}" disabled>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          <span class="btn-text">Votación no disponible</span>
        </button>` : `
        <button class="btn-vote" id="btnVote-${pinata.id}" onclick="castVote(${pinata.id})">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span class="btn-text">Votar por esta piñata</span>
        </button>`;

    card.innerHTML = `
      <div class="leader-badge" id="badge-${pinata.id}" style="display: none;">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
        </svg>
        Líder actual
      </div>

      <div class="my-vote-badge" id="myVoteBadge-${pinata.id}" style="display: none;">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Tu voto
      </div>

      <div class="card-media" onclick="openModal(${pinata.id})">
        <img src="${pinata.image}" alt="${pinata.title}" loading="lazy" id="img-${pinata.id}">
        <div class="zoom-overlay">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            <line x1="11" y1="8" x2="11" y2="14"></line>
            <line x1="8" y1="11" x2="14" y2="11"></line>
          </svg>
          Ver detalle
        </div>
      </div>

      <div class="card-body">
        ${noticeBadge}
        <div class="card-number">Nivel 0${pinata.id}</div>
        <h2 class="card-title">${pinata.title}</h2>
        <div class="card-author">${pinata.author}</div>
        ${pinata.description ? `<p class="card-description">${pinata.description}</p>` : ""}

        <div class="vote-progress-wrapper">
          <div class="vote-stats">
            <span class="vote-count" id="count-${pinata.id}">0 votos</span>
            <span class="vote-percentage" id="percent-${pinata.id}">0%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="bar-${pinata.id}"></div>
          </div>
        </div>

        ${voteButton}
      </div>
    `;

    grid.appendChild(card);
  });
}

// ====================================================================
// BLOQUEO VISUAL POR DISPOSITIVO Y CIERRE DE VOTACIÓN
// ====================================================================

function applyVotingLockUI() {
  if (isVotingClosed) {
    PINATAS_DATA.forEach(p => {
      if (p.disabled) return; // Los niveles sin piñata conservan su leyenda
      const btn = document.getElementById(`btnVote-${p.id}`);
      if (btn) {
        btn.disabled = true;
        btn.querySelector(".btn-text").textContent = "Votación Concluida";
      }
    });
    return;
  }

  if (CONFIG.ALLOW_MULTIPLE_VOTES) return;

  const votedPinataId = localStorage.getItem("pinata_voted_id");
  if (!votedPinataId) return;

  PINATAS_DATA.forEach(p => {
    if (p.disabled) return; // Los niveles sin piñata conservan su leyenda
    const btn = document.getElementById(`btnVote-${p.id}`);
    const card = document.getElementById(`card-${p.id}`);
    const myBadge = document.getElementById(`myVoteBadge-${p.id}`);

    if (btn) {
      btn.disabled = true;
      if (p.id == votedPinataId) {
        btn.classList.add("voted-btn");
        btn.querySelector(".btn-text").textContent = "Tu voto registrado";
        if (card) card.classList.add("my-vote");
        if (myBadge) myBadge.style.display = "flex";
      } else {
        btn.querySelector(".btn-text").textContent = "Voto ya emitido";
      }
    }
  });
}

// ====================================================================
// CARGA Y SINCRONIZACIÓN DE VOTOS
// ====================================================================

async function loadVotes() {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from('pinata_votes')
        .select('*');

      if (error) throw error;

      if (data && data.length > 0) {
        data.forEach(item => {
          votes[item.id] = item.votes || 0;
        });
        updateUI();
      }
    } catch (err) {
      console.error("Error al cargar votos desde Supabase:", err);
      fallbackLocalLoad();
    }
  } else {
    fallbackLocalLoad();
  }
}

function fallbackLocalLoad() {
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

function subscribeToRealtime() {
  if (!supabaseClient) return;

  supabaseClient
    .channel('pinata_votes_live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'pinata_votes' },
      (payload) => {
        if (payload.new && payload.new.id) {
          votes[payload.new.id] = payload.new.votes;
          updateUI();
        }
      }
    )
    .subscribe();
}

// ====================================================================
// EMITIR UN VOTO (CON PROTECCIÓN CONTRA VOTOS DUPLICADOS)
// ====================================================================

async function castVote(pinataId) {
  // Bloquear votos en niveles que no entregaron piñata
  const targetPinata = PINATAS_DATA.find(p => p.id === pinataId);
  if (targetPinata && targetPinata.disabled) {
    showToast("Este nivel no presentó piñata, por lo que no recibe votos.", "info");
    return;
  }

  // Comprobar si el periodo de votación concluyó
  if (isVotingClosed || new Date() >= CONFIG.CLOSING_DATE) {
    showToast("El periodo de votación ha concluido oficialmente.", "info");
    applyVotingLockUI();
    return;
  }

  // Comprobar si este dispositivo ya votó
  if (!CONFIG.ALLOW_MULTIPLE_VOTES) {
    const hasVoted = localStorage.getItem("pinata_voted_id");
    if (hasVoted) {
      showToast("Ya has emitido tu voto con este dispositivo.", "info");
      applyVotingLockUI();
      return;
    }
  }

  // Si está conectado a Supabase, verificar y registrar mediante RPC
  if (supabaseClient) {
    try {
      const { data: voteSuccess, error } = await supabaseClient.rpc('vote_for_pinata', {
        pinata_id: pinataId,
        p_voter_token: deviceVoterToken
      });

      if (error) {
        console.error("Error en Supabase RPC:", error);
        showToast("Hubo un error al registrar tu voto en la nube.", "error");
        return;
      }

      if (voteSuccess === false) {
        showToast("Este dispositivo ya registró un voto previamente en el concurso.", "info");
        localStorage.setItem("pinata_voted_id", pinataId);
        applyVotingLockUI();
        return;
      }
    } catch (err) {
      console.error("Error enviando voto a Supabase:", err);
    }
  }

  // Registrar localmente el voto para bloquear futuros intentos
  if (!CONFIG.ALLOW_MULTIPLE_VOTES) {
    localStorage.setItem("pinata_voted_id", pinataId);
  }

  // Incrementar en memoria local
  votes[pinataId] = (votes[pinataId] || 0) + 1;
  localStorage.setItem("pinata_votes", JSON.stringify(votes));
  updateUI();

  // Bloquear los botones inmediatamente en la pantalla
  applyVotingLockUI();

  // Animación visual de pulso y confeti
  const card = document.getElementById(`card-${pinataId}`);
  if (card) {
    card.classList.remove("card-voted-pulse");
    void card.offsetWidth;
    card.classList.add("card-voted-pulse");
  }

  triggerConfetti();

  const selectedPinata = PINATAS_DATA.find(p => p.id === pinataId);
  showToast(`Su voto por "${selectedPinata.title}" ha sido registrado correctamente.`);
}

// ====================================================================
// ACTUALIZACIÓN DE INTERFAZ Y ESTADÍSTICAS
// ====================================================================

function updateUI() {
  const total = Object.values(votes).reduce((sum, v) => sum + v, 0);

  const totalEl = document.getElementById("totalVotesGlobal");
  if (totalEl) totalEl.textContent = total;

  let maxVotes = 0;
  for (let id in votes) {
    if (votes[id] > maxVotes) maxVotes = votes[id];
  }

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

    const isLeader = maxVotes > 0 && count === maxVotes;
    if (cardEl) {
      if (isLeader) cardEl.classList.add("leader");
      else cardEl.classList.remove("leader");
    }
    if (badgeEl) {
      badgeEl.style.display = isLeader ? "flex" : "none";
    }
  });

  updatePodium(total);
}

function updatePodium(total) {
  const podiumContainer = document.getElementById("podiumList");
  if (!podiumContainer) return;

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

    const rankLabels = ["01", "02", "03", "04"];

    item.innerHTML = `
      <div class="podium-rank rank-${rank}">${rankLabels[index]}</div>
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
      particleCount: 85,
      spread: 75,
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
  modalDesc.textContent = pinata.description || "";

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
  toast.innerHTML = `<span>${message}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ====================================================================
// EFECTO DE COPOS DE NIEVE CAYENDO (SNOWFALL)
// ====================================================================

function initSnowfall() {
  const canvas = document.getElementById("snowCanvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  // Cantidad de copos (optimizado para no consumir recursos)
  const isMobile = window.innerWidth < 768;
  const flakeCount = isMobile ? 30 : 60;
  const flakes = [];

  for (let i = 0; i < flakeCount; i++) {
    flakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 2.8 + 1.2,
      density: Math.random() * flakeCount,
      speed: Math.random() * 0.9 + 0.4,
      wind: Math.random() * 0.4 - 0.2,
      opacity: Math.random() * 0.55 + 0.35,
      step: Math.random() * 100
    });
  }

  function renderSnow() {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < flakeCount; i++) {
      const f = flakes[i];

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2, false);
      ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
      ctx.fill();

      // Movimiento vertical y oscilación horizontal sutil
      f.step += 0.01;
      f.y += f.speed;
      f.x += Math.sin(f.step) * 0.6 + f.wind;

      // Reaparecer arriba al salir del borde inferior o lateral
      if (f.y > height + 5) {
        f.y = -10;
        f.x = Math.random() * width;
      }
      if (f.x > width + 10) {
        f.x = -5;
      } else if (f.x < -10) {
        f.x = width + 5;
      }
    }

    requestAnimationFrame(renderSnow);
  }

  renderSnow();
}

// ====================================================================
// FUNCIONES DE ADMINISTRACIÓN
// ====================================================================

async function resetVotes() {
  const pin = prompt("Ingresa el PIN de administrador para reiniciar el conteo:");
  if (pin === CONFIG.ADMIN_PIN) {
    if (confirm("¿Estás seguro de que deseas poner el conteo de todos los votos en CERO (0) y habilitar a todos los dispositivos para volver a votar?")) {
      votes = { 1: 0, 2: 0, 3: 0, 4: 0 };
      localStorage.removeItem("pinata_voted_id");
      localStorage.removeItem("pinata_votes");
      updateUI();
      renderPinatasGrid();

      if (supabaseClient) {
        try {
          const { error } = await supabaseClient.rpc('reset_all_votes');
          if (error) console.error("Error al reiniciar en Supabase:", error);
          else showToast("Votos y registro de dispositivos reiniciados exitosamente.");
        } catch (e) {
          console.error("Error reiniciando en Supabase:", e);
        }
      } else {
        showToast("Votos locales reiniciados.");
      }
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
