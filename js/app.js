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

  if (pantallaActual === 2) {
    inicializarRegistro();
  } else if (typeof mensajeGuardado !== "undefined" && mensajeGuardado) {
    mensajeGuardado.style.display = "none";
  }
}

botonesNav.forEach(function (boton) {
  boton.addEventListener("click", function () {
    irAPantalla(Number(boton.dataset.pantalla));
  });
});

// ===== Deslizar con el dedo / mouse =====
const UMBRAL_DESLIZAMIENTO = 60;
let inicioX = 0;
let inicioY = 0;
let deslizamientoValido = false;

visor.addEventListener("touchstart", function (e) {
  const toque = e.touches[0];
  inicioX = toque.clientX;
  inicioY = toque.clientY;
  deslizamientoValido = !e.target.closest("input, textarea, button");
}, { passive: true });

visor.addEventListener("touchend", function (e) {
  if (!deslizamientoValido) return;
  const toque = e.changedTouches[0];
  const dx = toque.clientX - inicioX;
  const dy = toque.clientY - inicioY;
  if (Math.abs(dx) > UMBRAL_DESLIZAMIENTO && Math.abs(dx) > Math.abs(dy) * 1.5) {
    irAPantalla(pantallaActual + (dx < 0 ? 1 : -1));
  }
}, { passive: true });

// ===== Inventario y saldo en Inicio =====
function obtenerInventarioGuardado() {
  const raw = localStorage.getItem("inventario");
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (e) {
      return {};
    }
  }
  const inicial = {};
  PRODUCTOS.forEach(function (p) {
    inicial[p.id] = 0;
  });
  return inicial;
}

function mostrarInventario() {
  const lista = document.getElementById("lista-inventario");
  const inv = obtenerInventarioGuardado();
  lista.innerHTML = PRODUCTOS.map(function (p) {
    const stock = inv[p.id] || 0;
    return '<li class="fila">' +
      '<span class="nombre">' + p.nombre + "</span>" +
      '<span class="precio">' + formatoPesos(p.precio) + " · Stock: " + stock + "</span>" +
      "</li>";
  }).join("");
}

function cargarSaldoGlobal() {
  const saldoGlobal = Number(localStorage.getItem("saldoGlobal") || "0");
  const saldoElem = document.getElementById("saldo-actual");
  saldoElem.textContent = formatoPesos(isNaN(saldoGlobal) ? 0 : saldoGlobal);
}

// ===== Pantalla Registro =====
const listaRegistro = document.getElementById("lista-registro");
const totalVendidoElem = document.getElementById("total-vendido");
const btnGuardar = document.getElementById("btn-guardar");
const mensajeGuardado = document.getElementById("mensaje-guardado");

let inventarioAnterior = {};
let inventarioActual = {};

function renderizarListaRegistro() {
  listaRegistro.innerHTML = PRODUCTOS.map(function (producto) {
    const stockBase = inventarioAnterior[producto.id] || 0;
    inventarioActual[producto.id] = stockBase;

    return '<li class="fila" data-id="' + producto.id + '">' +
      '<span class="nombre">' + producto.nombre + "</span>" +
      '<div class="control">' +
        '<button type="button" class="boton-cant menos">−</button>' +
        '<input type="number" min="0" class="cantidad" value="' + stockBase + '">' +
        '<button type="button" class="boton-cant mas">+</button>' +
      "</div>" +
      "</li>";
  }).join("");
}

function calcularTotalVendido() {
  let total = 0;
  PRODUCTOS.forEach(function (producto) {
    const anterior = inventarioAnterior[producto.id] || 0;
    const actual = inventarioActual[producto.id] || 0;
    const vendidos = Math.max(anterior - actual, 0);
    total += vendidos * producto.precio;
  });
  return total;
}

function actualizarTotalVendido() {
  totalVendidoElem.textContent = formatoPesos(calcularTotalVendido());
}

function fijarCantidad(productoId, inputElem, nuevoValor) {
  const limpio = Math.max(0, Math.floor(Number(nuevoValor) || 0));
  inventarioActual[productoId] = limpio;
  inputElem.value = limpio;
  actualizarTotalVendido();
}

function inicializarRegistro() {
  inventarioAnterior = obtenerInventarioGuardado();
  inventarioActual = {};
  renderizarListaRegistro();
  actualizarTotalVendido();

  listaRegistro.querySelectorAll(".fila").forEach(function (fila) {
    const productoId = fila.dataset.id;
    const btnMas = fila.querySelector(".boton-cant.mas");
    const btnMenos = fila.querySelector(".boton-cant.menos");
    const inputCantidad = fila.querySelector("input.cantidad");

    btnMas.addEventListener("click", function () {
      fijarCantidad(productoId, inputCantidad, Number(inputCantidad.value) + 1);
    });

    btnMenos.addEventListener("click", function () {
      fijarCantidad(productoId, inputCantidad, Number(inputCantidad.value) - 1);
    });

    inputCantidad.addEventListener("input", function () {
      fijarCantidad(productoId, inputCantidad, inputCantidad.value);
    });
  });
}

btnGuardar.addEventListener("click", function () {
  localStorage.setItem("inventario", JSON.stringify(inventarioActual));

  const hoy = new Date().toISOString().slice(0, 10);
  const totalVendido = calcularTotalVendido();
  const registroDia = {
    fecha: hoy,
    inventario: Object.assign({}, inventarioActual),
    totalVendido: totalVendido
  };

  let registros = [];
  try {
    registros = JSON.parse(localStorage.getItem("registrosDias") || "[]");
  } catch (e) {
    registros = [];
  }

  const indexExistente = registros.findIndex(function (r) {
    return r.fecha === hoy;
  });
  if (indexExistente >= 0) {
    registros[indexExistente] = registroDia;
  } else {
    registros.push(registroDia);
  }
  localStorage.setItem("registrosDias", JSON.stringify(registros));

  let saldoGlobal = Number(localStorage.getItem("saldoGlobal") || "0");
  if (isNaN(saldoGlobal)) saldoGlobal = 0;
  saldoGlobal += totalVendido;
  localStorage.setItem("saldoGlobal", String(saldoGlobal));

  cargarSaldoGlobal();
  mostrarInventario();

  mensajeGuardado.style.display = "block";
  mensajeGuardado.textContent = "Día registrado con éxito";

  setTimeout(function () {
    irAPantalla(1);
    mensajeGuardado.style.display = "none";
  }, 1500);
});

// ===== Arranque =====
cargarSaldoGlobal();
mostrarInventario();
irAPantalla(1);