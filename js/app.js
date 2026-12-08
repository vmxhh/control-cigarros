// ===== Utilidades =====
function formatoPesos(numero) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0
  }).format(numero);
}

// ===== Navegación entre pantallas =====
// 0 = Historial, 1 = Inicio, 2 = Registro
const pantallas = document.getElementById("pantallas");
const visor = document.getElementById("visor");
const botonesNav = document.querySelectorAll(".boton-nav");
let pantallaActual = 1;

function irAPantalla(indice) {
  pantallaActual = Math.max(0, Math.min(2, indice));
  pantallas.style.transform = "translateX(-" + pantallaActual * 100 + "%)";
  botonesNav.forEach(function (boton) {
    boton.classList.toggle("activo", Number(boton.dataset.pantalla) === pantallaActual);
  });
}

botonesNav.forEach(function (boton) {
  boton.addEventListener("click", function () {
    irAPantalla(Number(boton.dataset.pantalla));
  });
});

// ===== Deslizar con el dedo =====
const UMBRAL_DESLIZAMIENTO = 60; // píxeles mínimos para contar como deslizamiento
let inicioX = 0;
let inicioY = 0;
let deslizamientoValido = false;

visor.addEventListener("touchstart", function (e) {
  const toque = e.touches[0];
  inicioX = toque.clientX;
  inicioY = toque.clientY;
  // No deslizar si el dedo empezó sobre un campo de texto o número
  deslizamientoValido = !e.target.closest("input, textarea");
}, { passive: true });

visor.addEventListener("touchend", function (e) {
  if (!deslizamientoValido) return;
  const toque = e.changedTouches[0];
  const dx = toque.clientX - inicioX;
  const dy = toque.clientY - inicioY;
  // Solo cuenta si el movimiento fue claramente horizontal
  if (Math.abs(dx) > UMBRAL_DESLIZAMIENTO && Math.abs(dx) > Math.abs(dy) * 1.5) {
    irAPantalla(pantallaActual + (dx < 0 ? 1 : -1));
  }
}, { passive: true });

// ===== Inventario (por ahora solo muestra nombre y precio) =====
function mostrarInventario() {
  const lista = document.getElementById("lista-inventario");
  lista.innerHTML = PRODUCTOS.map(function (p) {
    return '<li class="fila"><span class="nombre">' + p.nombre +
           '</span><span class="precio">' + formatoPesos(p.precio) + "</span></li>";
  }).join("");
}

// ===== Arranque =====
mostrarInventario();
irAPantalla(1);