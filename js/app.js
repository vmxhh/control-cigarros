// ===== Utilidades =====
function formatoPesos(numero) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0
  }).format(numero);
}

function escaparTexto(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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

  if (pantallaActual === 0) {
    renderizarHistorial();
  } else if (pantallaActual === 2) {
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
  deslizamientoValido = !e.target.closest("input, textarea, button, select");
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
      '<span class="nombre">' + escaparTexto(p.nombre) + "</span>" +
      '<span class="precio">' + formatoPesos(p.precio) + " · Stock: " + stock + "</span>" +
      "</li>";
  }).join("");
}

function cargarSaldoGlobal() {
  const saldoGlobal = Number(localStorage.getItem("saldoGlobal") || "0");
  const saldoElem = document.getElementById("saldo-actual");
  saldoElem.textContent = formatoPesos(isNaN(saldoGlobal) ? 0 : saldoGlobal);
}

// ===== Pantalla Historial =====
const contenedorHistorial = document.getElementById("contenedor-historial");
const accionesHistorial = document.getElementById("acciones-historial");
const btnLimpiarHistorial = document.getElementById("btn-limpiar-historial");

function obtenerRegistrosDias() {
  try {
    const parsed = JSON.parse(localStorage.getItem("registrosDias") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function renderizarHistorial() {
  const registros = obtenerRegistrosDias().slice().sort(function (a, b) {
    return String(b.fecha).localeCompare(String(a.fecha));
  });

  if (!registros.length) {
    accionesHistorial.style.display = "none";
    contenedorHistorial.innerHTML = '<p class="aviso">Aún no hay días registrados.</p>';
    return;
  }

  accionesHistorial.style.display = "flex";

  const htmlDias = registros.map(function (reg) {
    const vendido = Number(reg.totalVendido) || 0;
    const gastos = Array.isArray(reg.gastos) ? reg.gastos : [];
    const totalGastos = reg.totalGastos !== undefined
      ? Number(reg.totalGastos) || 0
      : gastos.reduce(function (acc, g) { return acc + (Number(g.monto) || 0); }, 0);
    const cambio = reg.impactoSaldo !== undefined ? Number(reg.impactoSaldo) || 0 : (vendido - totalGastos);
    const signo = cambio > 0 ? "+" : "";

    const gastosHtml = gastos.length
      ? '<ul class="lista-detalle">' + gastos.map(function (g) {
          return "<li><span>" + escaparTexto(g.detalle || "Gasto") + "</span><strong>" + formatoPesos(Number(g.monto) || 0) + "</strong></li>";
        }).join("") + "</ul>"
      : '<p class="ayuda-texto">Sin gastos registrados ese día.</p>';

    const invDia = reg.inventario || {};
    const conStock = PRODUCTOS.filter(function (p) {
      return (invDia[p.id] || 0) > 0;
    });

    const stockHtml = conStock.length
      ? '<ul class="lista-detalle">' + conStock.map(function (p) {
          return "<li><span>" + escaparTexto(p.nombre) + "</span><strong>" + (invDia[p.id] || 0) + " un.</strong></li>";
        }).join("") + "</ul>"
      : '<p class="ayuda-texto">Sin unidades en stock al cierre.</p>';

    return '<article class="tarjeta-dia">' +
      '<button type="button" class="cabecera-dia">' +
        "<div>" +
          '<span class="dia-fecha">' + escaparTexto(reg.fecha) + "</span>" +
          '<span class="dia-resumen">Ventas: ' + formatoPesos(vendido) + " · Gastos: " + formatoPesos(totalGastos) + "</span>" +
        "</div>" +
        '<span class="dia-cambio">' + signo + formatoPesos(cambio) + "</span>" +
      "</button>" +
      '<div class="detalle-dia">' +
        "<h3>Gastos del día</h3>" +
        gastosHtml +
        "<h3>Stock al cierre (con unidades)</h3>" +
        stockHtml +
      "</div>" +
      "</article>";
  }).join("");

  contenedorHistorial.innerHTML = '<div class="lista-historial">' + htmlDias + "</div>";

  contenedorHistorial.querySelectorAll(".cabecera-dia").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const tarjeta = btn.closest(".tarjeta-dia");
      if (tarjeta) {
        tarjeta.classList.toggle("abierto");
      }
    });
  });
}

btnLimpiarHistorial.addEventListener("click", function () {
  if (confirm("¿Seguro que quieres borrar el historial de días guardados?")) {
    localStorage.removeItem("registrosDias");
    renderizarHistorial();
  }
});

// ===== Pantalla Registro: ventas, pedidos y gastos =====
const listaRegistro = document.getElementById("lista-registro");
const totalVendidoElem = document.getElementById("total-vendido");
const resumenDiaElem = document.getElementById("resumen-dia");
const btnGuardar = document.getElementById("btn-guardar");
const mensajeGuardado = document.getElementById("mensaje-guardado");

const selectPedidoProducto = document.getElementById("select-pedido-producto");
const inputPedidoCantidad = document.getElementById("input-pedido-cantidad");
const btnAgregarPedido = document.getElementById("btn-agregar-pedido");

const inputGastoDetalle = document.getElementById("input-gasto-detalle");
const inputGastoMonto = document.getElementById("input-gasto-monto");
const btnAgregarGasto = document.getElementById("btn-agregar-gasto");
const listaGastosHoy = document.getElementById("lista-gastos-hoy");

let inventarioAnterior = {};
let inventarioActual = {};
let gastosHoy = [];

function poblarSelectPedidos() {
  selectPedidoProducto.innerHTML = PRODUCTOS.map(function (p) {
    return '<option value="' + p.id + '">' + escaparTexto(p.nombre) + "</option>";
  }).join("");
}

function calcularTotalGastos() {
  return gastosHoy.reduce(function (acc, g) {
    return acc + (Number(g.monto) || 0);
  }, 0);
}

function renderizarGastosHoy() {
  if (!gastosHoy.length) {
    listaGastosHoy.innerHTML = "";
    return;
  }
  listaGastosHoy.innerHTML = gastosHoy.map(function (g, idx) {
    return '<li class="item-gasto">' +
      "<span>" + escaparTexto(g.detalle) + " · <strong>" + formatoPesos(g.monto) + "</strong></span>" +
      '<button type="button" class="btn-quitar-gasto" data-idx="' + idx + '" title="Quitar">✕</button>' +
      "</li>";
  }).join("");

  listaGastosHoy.querySelectorAll(".btn-quitar-gasto").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const idx = Number(btn.dataset.idx);
      gastosHoy.splice(idx, 1);
      renderizarGastosHoy();
      actualizarResumenRegistro();
    });
  });
}

function renderizarListaRegistro() {
  listaRegistro.innerHTML = PRODUCTOS.map(function (producto) {
    const stockBase = inventarioAnterior[producto.id] || 0;
    const valorActual = inventarioActual[producto.id] !== undefined ? inventarioActual[producto.id] : stockBase;

    return '<li class="fila" data-id="' + producto.id + '">' +
      '<div class="nombre">' +
        "<div>" +
          "<div>" + escaparTexto(producto.nombre) + "</div>" +
          '<small class="precio">Base: ' + stockBase + " · " + formatoPesos(producto.precio) + "</small>" +
        "</div>" +
      "</div>" +
      '<div class="control">' +
        '<button type="button" class="boton-cant menos">−</button>' +
        '<input type="number" min="0" class="cantidad" value="' + valorActual + '">' +
        '<button type="button" class="boton-cant mas">+</button>' +
      "</div>" +
      "</li>";
  }).join("");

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

function actualizarResumenRegistro() {
  const vendido = calcularTotalVendido();
  const gastos = calcularTotalGastos();
  const impactoSaldo = vendido - gastos;
  const signo = impactoSaldo > 0 ? "+" : "";

  totalVendidoElem.textContent = formatoPesos(vendido);
  resumenDiaElem.textContent =
    "Gastos hoy: " + formatoPesos(gastos) +
    " · Cambio saldo: " + signo + formatoPesos(impactoSaldo);
}

function fijarCantidad(productoId, inputElem, nuevoValor) {
  const limpio = Math.max(0, Math.floor(Number(nuevoValor) || 0));
  inventarioActual[productoId] = limpio;
  if (inputElem) {
    inputElem.value = limpio;
  }
  actualizarResumenRegistro();
}

btnAgregarPedido.addEventListener("click", function () {
  const prodId = selectPedidoProducto.value;
  const cant = Math.floor(Number(inputPedidoCantidad.value) || 0);
  if (!prodId || cant <= 0) return;

  inventarioAnterior[prodId] = (inventarioAnterior[prodId] || 0) + cant;
  inventarioActual[prodId] = (inventarioActual[prodId] || 0) + cant;

  inputPedidoCantidad.value = "";
  renderizarListaRegistro();
  actualizarResumenRegistro();
});

btnAgregarGasto.addEventListener("click", function () {
  const monto = Math.floor(Number(inputGastoMonto.value) || 0);
  const detalle = (inputGastoDetalle.value || "").trim() || "Gasto del día";
  if (monto <= 0) return;

  gastosHoy.push({ detalle: detalle, monto: monto });
  inputGastoDetalle.value = "";
  inputGastoMonto.value = "";
  renderizarGastosHoy();
  actualizarResumenRegistro();
});

function inicializarRegistro() {
  inventarioAnterior = obtenerInventarioGuardado();
  inventarioActual = Object.assign({}, inventarioAnterior);
  gastosHoy = [];

  poblarSelectPedidos();
  renderizarGastosHoy();
  renderizarListaRegistro();
  actualizarResumenRegistro();
}

btnGuardar.addEventListener("click", function () {
  localStorage.setItem("inventario", JSON.stringify(inventarioActual));

  const hoy = new Date().toISOString().slice(0, 10);
  const totalVendido = calcularTotalVendido();
  const totalGastos = calcularTotalGastos();
  const impactoSaldo = totalVendido - totalGastos;

  const registroDia = {
    fecha: hoy,
    inventario: Object.assign({}, inventarioActual),
    totalVendido: totalVendido,
    gastos: gastosHoy.slice(),
    totalGastos: totalGastos,
    impactoSaldo: impactoSaldo
  };

  let registros = obtenerRegistrosDias();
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
  saldoGlobal += impactoSaldo;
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