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
    .replace(/\u0026/g, "\u0026amp;")
    .replace(/\u003C/g, "\u0026lt;")
    .replace(/\u003E/g, "\u0026gt;")
    .replace(/\u0022/g, "\u0026quot;");
}

function fechaHoyISO() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return anio + "-" + mes + "-" + dia;
}

function actualizarSaludoSegunHora() {
  if (typeof renderSaludo === "function") {
    renderSaludo();
    return;
  }
  const saludoElem = document.getElementById("saludo-tiempo");
  const nombreElem = document.getElementById("nombre-yasna");
  const hora = new Date().getHours();
  if (saludoElem) {
    saludoElem.textContent = hora < 12 ? "Buenos días" : (hora < 20 ? "Buenas tardes" : "Buenas noches");
  }
  if (nombreElem) {
    nombreElem.textContent = "Yasna";
  }
}

const NOMBRES_MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

function parsearFechaPartes(fechaISO) {
  const partes = String(fechaISO || "").split("-");
  if (partes.length !== 3) return null;
  const anio = partes[0];
  const mesIdx = Number(partes[1]) - 1;
  const diaNum = Number(partes[2]);
  if (!anio || isNaN(mesIdx) || mesIdx < 0 || mesIdx > 11 || isNaN(diaNum)) return null;
  return {
    anio: anio,
    mesNombre: NOMBRES_MESES[mesIdx],
    diaDosDigitos: String(diaNum).padStart(2, "0")
  };
}

// ===== Catálogo de productos editable (persiste en localStorage) =====
function cargarCatalogoProductos() {
  const raw = localStorage.getItem("catalogoProductos");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        PRODUCTOS.length = 0;
        parsed.forEach(function (item) {
          PRODUCTOS.push(item);
        });
        return;
      }
    } catch (e) {
      // Usa PRODUCTOS por defecto si falla el parseo
    }
  }
  if (Array.isArray(window.PRODUCTOS)) {
    localStorage.setItem("catalogoProductos", JSON.stringify(PRODUCTOS));
  }
}

function guardarCatalogoProductos() {
  localStorage.setItem("catalogoProductos", JSON.stringify(PRODUCTOS));
}

// ===== Ajustes y alertas guardadas =====
function obtenerAjustesApp() {
  const defecto = {
    umbralStockBajo: 3,
    recordarJueves: true,
    recordarViernes: true
  };
  try {
    const raw = localStorage.getItem("ajustesApp");
    if (!raw) return defecto;
    return Object.assign({}, defecto, JSON.parse(raw));
  } catch (e) {
    return defecto;
  }
}

function guardarAjustesApp(nuevosAjustes) {
  localStorage.setItem("ajustesApp", JSON.stringify(nuevosAjustes));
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
  } else if (pantallaActual === 1) {
    actualizarSaludoSegunHora();
    cargarSaldoGlobal();
    mostrarInventario();
  } else if (pantallaActual === 2) {
    inicializarRegistro();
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

// ===== Almacenamiento base =====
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

function obtenerSaldoGlobal() {
  const saldo = Number(localStorage.getItem("saldoGlobal") || "0");
  return isNaN(saldo) ? 0 : saldo;
}

function guardarSaldoGlobal(nuevoSaldo) {
  localStorage.setItem("saldoGlobal", String(nuevoSaldo));
}

function obtenerRegistrosDias() {
  try {
    const parsed = JSON.parse(localStorage.getItem("registrosDias") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function guardarRegistrosDias(lista) {
  localStorage.setItem("registrosDias", JSON.stringify(lista));
}

function buscarOCrearDia(registros, fechaISO) {
  const fechaValida = fechaISO || fechaHoyISO();
  let dia = registros.find(function (r) { return r.fecha === fechaValida; });
  if (!dia) {
    dia = {
      id: fechaValida + "-" + Math.random().toString(36).slice(2, 7),
      fecha: fechaValida,
      totalVendido: 0,
      ventas: [],
      gastos: [],
      pedidos: [],
      ingresos: [],
      totalIngresos: 0,
      totalGastos: 0,
      impactoSaldo: 0,
      inventarioCierre: obtenerInventarioGuardado()
    };
    registros.push(dia);
  }
  if (!dia.id) {
    dia.id = dia.fecha + "-" + Math.random().toString(36).slice(2, 7);
  }
  if (!Array.isArray(dia.ventas)) dia.ventas = [];
  if (!Array.isArray(dia.gastos)) dia.gastos = [];
  if (!Array.isArray(dia.pedidos)) dia.pedidos = [];
  if (!Array.isArray(dia.ingresos)) dia.ingresos = [];
  return dia;
}

function recalcularTotalesDia(dia) {
  const vendido = Number(dia.totalVendido) || 0;
  const totalIngresos = (Array.isArray(dia.ingresos) ? dia.ingresos : []).reduce(function (acc, ing) {
    return acc + (Number(ing.monto) || 0);
  }, 0);
  const totalGastos = (Array.isArray(dia.gastos) ? dia.gastos : []).reduce(function (acc, g) {
    return acc + (Number(g.monto) || 0);
  }, 0);
  dia.totalIngresos = totalIngresos;
  dia.totalGastos = totalGastos;
  dia.impactoSaldo = vendido + totalIngresos - totalGastos;
}

// ===== Inicio: Saldo con ojo, Pedido, Gasto y Stock desplegable =====
let saldoOculto = false;
const btnToggleSaldo = document.getElementById("btn-toggle-saldo");
const saldoElem = document.getElementById("saldo-actual");
const iconoOjo = document.getElementById("icono-ojo");

const svgOjoAbierto =
  '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>' +
  '<circle cx="12" cy="12" r="3"></circle>';

const svgOjoCerrado =
  '<path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path>' +
  '<path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path>' +
  '<line x1="1" y1="1" x2="23" y2="23"></line>';

function cargarSaldoGlobal() {
  const saldo = obtenerSaldoGlobal();
  if (saldoOculto) {
    saldoElem.textContent = "••••••";
    if (iconoOjo) iconoOjo.innerHTML = svgOjoCerrado;
  } else {
    saldoElem.textContent = formatoPesos(saldo);
    if (iconoOjo) iconoOjo.innerHTML = svgOjoAbierto;
  }

  if (typeof actualizarPanelInicio === "function") {
    actualizarPanelInicio();
  }
}

btnToggleSaldo.addEventListener("click", function () {
  saldoOculto = !saldoOculto;
  cargarSaldoGlobal();
});

const btnToggleStock = document.getElementById("btn-toggle-stock");
const contenedorStockDesplegable = document.getElementById("contenedor-stock-desplegable");
let stockAbierto = false;

btnToggleStock.addEventListener("click", function () {
  stockAbierto = !stockAbierto;
  btnToggleStock.setAttribute("aria-expanded", stockAbierto ? "true" : "false");
  contenedorStockDesplegable.style.display = stockAbierto ? "block" : "none";
  if (stockAbierto) {
    mostrarInventario();
  }
});

function mostrarInventario() {
  const lista = document.getElementById("lista-inventario");
  const inv = obtenerInventarioGuardado();
  const ajustes = obtenerAjustesApp();
  const umbral = Number(ajustes.umbralStockBajo) || 0;

  lista.innerHTML = PRODUCTOS.map(function (p) {
    const stock = Number(inv[p.id]) || 0;
    const avisoBajo = umbral > 0 && stock <= umbral ? " · Bajo" : "";
    return '<li class="fila">' +
      '<span class="nombre">' + escaparTexto(p.nombre) + "</span>" +
      '<span class="precio">' + formatoPesos(p.precio) + " · Stock: " + stock + avisoBajo + "</span>" +
      "</li>";
  }).join("");
}

// Paneles desplegables en Inicio
const panelPedido = document.getElementById("panel-pedido");
const panelGasto = document.getElementById("panel-gasto");
const btnAbrirPedido = document.getElementById("btn-abrir-pedido");
const btnAbrirGasto = document.getElementById("btn-abrir-gasto");
const btnCerrarPedido = document.getElementById("btn-cerrar-pedido");
const btnCerrarGasto = document.getElementById("btn-cerrar-gasto");

const fechaPedidoInput = document.getElementById("fecha-pedido");
const selectPedidoCigarro = document.getElementById("select-pedido-cigarro");
const inputPedidoCant = document.getElementById("input-pedido-cant");
const btnAnadirItemPedido = document.getElementById("btn-anadir-item-pedido");
const listaPedidoItems = document.getElementById("lista-pedido-items");
const inputPedidoMonto = document.getElementById("input-pedido-monto");
const btnGuardarPedido = document.getElementById("btn-guardar-pedido");
const msgPedido = document.getElementById("msg-pedido");

const inputGastoNombre = document.getElementById("input-gasto-nombre");
const inputGastoValor = document.getElementById("input-gasto-valor");
const fechaGastoInput = document.getElementById("fecha-gasto");
const btnGuardarGasto = document.getElementById("btn-guardar-gasto");
const msgGasto = document.getElementById("msg-gasto");

let itemsPedidoActual = [];

function poblarSelectPedido() {
  selectPedidoCigarro.innerHTML = PRODUCTOS.map(function (p) {
    return '<option value="' + escaparTexto(p.id) + '">' + escaparTexto(p.nombre) + "</option>";
  }).join("");
}

function renderizarItemsPedido() {
  if (!itemsPedidoActual.length) {
    listaPedidoItems.innerHTML = '<p class="ayuda-texto">Aún no has agregado cigarros a este pedido.</p>';
    return;
  }

  listaPedidoItems.innerHTML = itemsPedidoActual.map(function (item, idx) {
    return '<li class="fila-pedido-item" data-idx="' + idx + '">' +
      '<span class="nombre-pedido-item">' + escaparTexto(item.nombre) + "</span>" +
      '<div class="control">' +
        '<button type="button" class="boton-cant menos-ped">−</button>' +
        '<input type="number" min="1" class="cantidad cant-ped" value="' + item.cantidad + '">' +
        '<button type="button" class="boton-cant mas-ped">+</button>' +
        '<button type="button" class="btn-quitar-item" title="Quitar">✕</button>' +
      "</div>" +
      "</li>";
  }).join("");

  listaPedidoItems.querySelectorAll(".fila-pedido-item").forEach(function (fila) {
    const idx = Number(fila.dataset.idx);
    const input = fila.querySelector(".cant-ped");
    const btnMas = fila.querySelector(".mas-ped");
    const btnMenos = fila.querySelector(".menos-ped");
    const btnQuitar = fila.querySelector(".btn-quitar-item");

    btnMas.addEventListener("click", function () {
      itemsPedidoActual[idx].cantidad = Math.max(1, (Number(itemsPedidoActual[idx].cantidad) || 1) + 1);
      renderizarItemsPedido();
    });

    btnMenos.addEventListener("click", function () {
      const nueva = (Number(itemsPedidoActual[idx].cantidad) || 1) - 1;
      if (nueva <= 0) {
        itemsPedidoActual.splice(idx, 1);
      } else {
        itemsPedidoActual[idx].cantidad = nueva;
      }
      renderizarItemsPedido();
    });

    input.addEventListener("input", function () {
      const val = Math.floor(Number(input.value) || 0);
      itemsPedidoActual[idx].cantidad = val > 0 ? val : 1;
      input.value = itemsPedidoActual[idx].cantidad;
    });

    btnQuitar.addEventListener("click", function () {
      itemsPedidoActual.splice(idx, 1);
      renderizarItemsPedido();
    });
  });
}

btnAbrirPedido.addEventListener("click", function () {
  panelGasto.style.display = "none";
  panelIngreso.style.display = "none";
  if (panelPedido.style.display === "block") {
    panelPedido.style.display = "none";
    return;
  }
  poblarSelectPedido();
  fechaPedidoInput.value = fechaHoyISO();
  inputPedidoCant.value = "";
  inputPedidoMonto.value = "";
  itemsPedidoActual = [];
  msgPedido.style.display = "none";
  renderizarItemsPedido();
  panelPedido.style.display = "block";
});

btnCerrarPedido.addEventListener("click", function () {
  panelPedido.style.display = "none";
});

btnAnadirItemPedido.addEventListener("click", function () {
  const prodId = selectPedidoCigarro.value;
  const cant = Math.floor(Number(inputPedidoCant.value) || 0);
  if (!prodId || cant <= 0) return;

  const prod = PRODUCTOS.find(function (p) { return p.id === prodId; });
  if (!prod) return;

  itemsPedidoActual.unshift({
    id: prod.id,
    nombre: prod.nombre,
    cantidad: cant
  });

  inputPedidoCant.value = "";
  renderizarItemsPedido();
});

btnGuardarPedido.addEventListener("click", function () {
  if (!itemsPedidoActual.length) {
    msgPedido.style.display = "block";
    msgPedido.textContent = "Agrega al menos un cigarro al pedido.";
    return;
  }

  const montoPedido = Math.max(0, Math.floor(Number(inputPedidoMonto.value) || 0));
  const fechaElegida = fechaPedidoInput.value || fechaHoyISO();

  const inv = obtenerInventarioGuardado();
  itemsPedidoActual.forEach(function (item) {
    inv[item.id] = (Number(inv[item.id]) || 0) + (Number(item.cantidad) || 0);
  });
  localStorage.setItem("inventario", JSON.stringify(inv));

  const registros = obtenerRegistrosDias();
  const dia = buscarOCrearDia(registros, fechaElegida);

  const resumenItems = itemsPedidoActual.map(function (it) {
    return { id: it.id, nombre: it.nombre, cantidad: it.cantidad };
  });

  const pedidoId = "ped-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
  dia.pedidos.unshift({
    id: pedidoId,
    fecha: fechaElegida,
    monto: montoPedido,
    items: resumenItems
  });

  if (montoPedido > 0) {
    dia.gastos.unshift({
      id: "gasto-ped-" + pedidoId,
      detalle: "Pedido de mercadería",
      monto: montoPedido,
      esPedido: true,
      pedidoId: pedidoId
    });
  }

  dia.inventarioCierre = Object.assign({}, inv);
  recalcularTotalesDia(dia);
  guardarRegistrosDias(registros);

  guardarSaldoGlobal(obtenerSaldoGlobal() - montoPedido);
  cargarSaldoGlobal();
  mostrarInventario();

  msgPedido.style.display = "block";
  msgPedido.textContent = "Pedido guardado y stock actualizado.";

  itemsPedidoActual = [];
  inputPedidoMonto.value = "";
  renderizarItemsPedido();

  setTimeout(function () {
    panelPedido.style.display = "none";
    msgPedido.style.display = "none";
  }, 1100);
});

btnAbrirGasto.addEventListener("click", function () {
  panelPedido.style.display = "none";
  panelIngreso.style.display = "none";
  if (panelGasto.style.display === "block") {
    panelGasto.style.display = "none";
    return;
  }
  inputGastoNombre.value = "";
  inputGastoValor.value = "";
  fechaGastoInput.value = fechaHoyISO();
  msgGasto.style.display = "none";
  panelGasto.style.display = "block";
});

btnCerrarGasto.addEventListener("click", function () {
  panelGasto.style.display = "none";
});

btnGuardarGasto.addEventListener("click", function () {
  const nombre = (inputGastoNombre.value || "").trim() || "Gasto";
  const monto = Math.floor(Number(inputGastoValor.value) || 0);
  const fechaElegida = fechaGastoInput.value || fechaHoyISO();

  if (monto <= 0) {
    msgGasto.style.display = "block";
    msgGasto.textContent = "Ingresa un monto mayor a $0.";
    return;
  }

  const registros = obtenerRegistrosDias();
  const dia = buscarOCrearDia(registros, fechaElegida);
  dia.gastos.unshift({
    id: "gasto-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    detalle: nombre,
    monto: monto,
    esPedido: false
  });
  recalcularTotalesDia(dia);
  guardarRegistrosDias(registros);

  guardarSaldoGlobal(obtenerSaldoGlobal() - monto);
  cargarSaldoGlobal();

  msgGasto.style.display = "block";
  msgGasto.textContent = "Gasto registrado.";

  inputGastoNombre.value = "";
  inputGastoValor.value = "";

  setTimeout(function () {
    panelGasto.style.display = "none";
    msgGasto.style.display = "none";
  }, 1000);
});

const panelIngreso = document.getElementById("panel-ingreso");
const btnAbrirIngreso = document.getElementById("btn-abrir-ingreso");
const btnCerrarIngreso = document.getElementById("btn-cerrar-ingreso");
const inputIngresoNombre = document.getElementById("input-ingreso-nombre");
const inputIngresoValor = document.getElementById("input-ingreso-valor");
const fechaIngresoInput = document.getElementById("fecha-ingreso");
const btnGuardarIngreso = document.getElementById("btn-guardar-ingreso");
const msgIngreso = document.getElementById("msg-ingreso");

btnAbrirIngreso.addEventListener("click", function () {
  panelGasto.style.display = "none";
  panelPedido.style.display = "none";
  if (panelIngreso.style.display === "block") {
    panelIngreso.style.display = "none";
    return;
  }
  inputIngresoNombre.value = "";
  inputIngresoValor.value = "";
  fechaIngresoInput.value = fechaHoyISO();
  msgIngreso.style.display = "none";
  panelIngreso.style.display = "block";
});

btnCerrarIngreso.addEventListener("click", function () {
  panelIngreso.style.display = "none";
});

btnGuardarIngreso.addEventListener("click", function () {
  const nombre = (inputIngresoNombre.value || "").trim() || "Ingreso";
  const monto = Math.floor(Number(inputIngresoValor.value) || 0);
  const fechaElegida = fechaIngresoInput.value || fechaHoyISO();

  if (monto <= 0) {
    msgIngreso.style.display = "block";
    msgIngreso.textContent = "Ingresa un monto mayor a $0.";
    return;
  }

  const registros = obtenerRegistrosDias();
  const dia = buscarOCrearDia(registros, fechaElegida);
  dia.ingresos.unshift({
    id: "ing-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    detalle: nombre,
    monto: monto
  });
  recalcularTotalesDia(dia);
  guardarRegistrosDias(registros);

  guardarSaldoGlobal(obtenerSaldoGlobal() + monto);
  cargarSaldoGlobal();

  msgIngreso.style.display = "block";
  msgIngreso.textContent = "Ingreso registrado.";

  inputIngresoNombre.value = "";
  inputIngresoValor.value = "";

  setTimeout(function () {
    panelIngreso.style.display = "none";
    msgIngreso.style.display = "none";
  }, 1000);
});

// ===== Pantalla Registro (conteo actual en cigarrera vs stock de ayer) =====
const listaRegistro = document.getElementById("lista-registro");
const totalVendidoElem = document.getElementById("total-vendido");
const resumenRegistroElem = document.getElementById("resumen-registro");
const fechaRegistroInput = document.getElementById("fecha-registro");
const btnGuardar = document.getElementById("btn-guardar");
const mensajeGuardado = document.getElementById("mensaje-guardado");

let stockContadoHoy = {};
let stockBaseRegistro = {};

function obtenerStockHoyEfectivo(productoId) {
  const stockPrevio = Math.max(0, Number(stockBaseRegistro[productoId]) || 0);
  const valorIngresado = stockContadoHoy[productoId];
  if (valorIngresado === null || valorIngresado === undefined) {
    return stockPrevio;
  }
  return Math.max(0, Math.floor(Number(valorIngresado) || 0));
}

function obtenerUnidadesVendidasProducto(productoId) {
  const stockPrevio = Math.max(0, Number(stockBaseRegistro[productoId]) || 0);
  const stockHoy = obtenerStockHoyEfectivo(productoId);
  return Math.max(0, stockPrevio - stockHoy);
}

function calcularTotalVendidoRegistro() {
  let total = 0;
  PRODUCTOS.forEach(function (producto) {
    const vendidas = obtenerUnidadesVendidasProducto(producto.id);
    total += vendidas * (Number(producto.precio) || 0);
  });
  return total;
}

function actualizarResumenFilaRegistro(fila, productoId) {
  if (!fila) return;

  const stockPrevio = Math.max(0, Number(stockBaseRegistro[productoId]) || 0);
  const vendidas = obtenerUnidadesVendidasProducto(productoId);
  const ayerElem = fila.querySelector(".dato-ayer");
  const vendidasElem = fila.querySelector(".dato-vendidas");

  if (ayerElem) {
    ayerElem.textContent = "Ayer: " + stockPrevio;
  }
  if (vendidasElem) {
    vendidasElem.textContent = "Vendidas: " + vendidas;
    vendidasElem.classList.toggle("tiene-venta", vendidas > 0);
  }
}

function actualizarTotalRegistroUI() {
  const total = calcularTotalVendidoRegistro();
  let totalUnidadesVendidas = 0;
  PRODUCTOS.forEach(function (p) {
    totalUnidadesVendidas += obtenerUnidadesVendidasProducto(p.id);
  });

  const elTotal = document.getElementById("total-vendido");
  const elResumen = document.getElementById("resumen-registro");
  if (elTotal) elTotal.textContent = formatoPesos(total);
  if (elResumen) elResumen.textContent = "Vendidas hoy: " + totalUnidadesVendidas + " un.";
}

function fijarStockHoyRegistro(fila, productoId, inputElem, nuevoValor) {
  const texto = nuevoValor === null || nuevoValor === undefined ? "" : String(nuevoValor).trim();
  if (texto === "") {
    stockContadoHoy[productoId] = null;
    const stockPrevio = Math.max(0, Number(stockBaseRegistro[productoId]) || 0);
    inputElem.value = "";
    inputElem.placeholder = String(stockPrevio);
    actualizarResumenFilaRegistro(fila, productoId);
    actualizarTotalRegistroUI();
    return;
  }

  const limpio = Math.max(0, Math.floor(Number(texto) || 0));
  stockContadoHoy[productoId] = limpio;
  inputElem.value = String(limpio);
  actualizarResumenFilaRegistro(fila, productoId);
  actualizarTotalRegistroUI();
}

function renderizarListaRegistro() {
  listaRegistro.innerHTML = PRODUCTOS.map(function (producto) {
    const stockPrevio = Math.max(0, Number(stockBaseRegistro[producto.id]) || 0);
    const marcado = stockContadoHoy[producto.id];
    const valorInput = marcado === null || marcado === undefined ? "" : String(marcado);
    const vendidas = obtenerUnidadesVendidasProducto(producto.id);
    const claseVendidas = vendidas > 0 ? "dato-vendidas tiene-venta" : "dato-vendidas";

    return '<li class="fila" data-id="' + escaparTexto(producto.id) + '">' +
      '<div class="nombre">' +
        "<div>" +
          "<div>" + escaparTexto(producto.nombre) + "</div>" +
          '<div class="sub-conteo-corto">' +
            '<span class="dato-ayer">Ayer: ' + stockPrevio + "</span>" +
            '<span class="sep-conteo">·</span>' +
            '<span class="' + claseVendidas + '">Vendidas: ' + vendidas + "</span>" +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="control">' +
        '<button type="button" class="boton-cant menos">−</button>' +
        '<input type="number" min="0" class="cantidad" value="' + escaparTexto(valorInput) + '" placeholder="' + stockPrevio + '">' +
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
      const actual = obtenerStockHoyEfectivo(productoId);
      fijarStockHoyRegistro(fila, productoId, inputCantidad, actual + 1);
    });

    btnMenos.addEventListener("click", function () {
      const actual = obtenerStockHoyEfectivo(productoId);
      fijarStockHoyRegistro(fila, productoId, inputCantidad, Math.max(0, actual - 1));
    });

    inputCantidad.addEventListener("input", function () {
      fijarStockHoyRegistro(fila, productoId, inputCantidad, inputCantidad.value);
    });
  });
}

function inicializarRegistro() {
  stockBaseRegistro = Object.assign({}, obtenerInventarioGuardado());
  stockContadoHoy = {};
  fechaRegistroInput.value = fechaHoyISO();
  mensajeGuardado.style.display = "none";
  renderizarListaRegistro();
  actualizarTotalRegistroUI();
}

btnGuardar.addEventListener("click", function () {
  const fechaElegida = fechaRegistroInput.value || fechaHoyISO();
  const totalVendidoHoy = calcularTotalVendidoRegistro();

  const inv = Object.assign({}, obtenerInventarioGuardado());
  const detalleVendidos = [];

  PRODUCTOS.forEach(function (p) {
    const stockPrevio = Math.max(0, Number(stockBaseRegistro[p.id]) || 0);
    const stockHoy = obtenerStockHoyEfectivo(p.id);
    const vendidas = Math.max(0, stockPrevio - stockHoy);

    if (vendidas > 0) {
      detalleVendidos.push({
        id: p.id,
        nombre: p.nombre,
        cantidad: vendidas,
        subtotal: vendidas * (Number(p.precio) || 0)
      });
    }

    inv[p.id] = stockHoy;
  });

  localStorage.setItem("inventario", JSON.stringify(inv));

  const registros = obtenerRegistrosDias();
  const dia = buscarOCrearDia(registros, fechaElegida);
  dia.totalVendido = (Number(dia.totalVendido) || 0) + totalVendidoHoy;
  if (totalVendidoHoy > 0) {
    dia.ventas.unshift({
      id: "venta-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      monto: totalVendidoHoy,
      items: detalleVendidos
    });
  }
  dia.inventarioCierre = Object.assign({}, inv);
  recalcularTotalesDia(dia);
  guardarRegistrosDias(registros);

  guardarSaldoGlobal(obtenerSaldoGlobal() + totalVendidoHoy);

  stockBaseRegistro = Object.assign({}, inv);
  stockContadoHoy = {};
  renderizarListaRegistro();
  actualizarTotalRegistroUI();
  cargarSaldoGlobal();
  mostrarInventario();

  mensajeGuardado.style.display = "block";
  mensajeGuardado.textContent = "Guardado con éxito";

  setTimeout(function () {
    mensajeGuardado.style.display = "none";
    irAPantalla(1);
  }, 800);
});

// ===== Menú y Ajustes (sin PIN) =====
const appContenedor = document.querySelector(".app");
const btnAbrirMenuAjustes = document.getElementById("btn-abrir-menu-ajustes");
const overlayAjustes = document.getElementById("overlay-ajustes");
const btnCerrarAjustes = document.getElementById("btn-cerrar-ajustes");
const tabsAjustes = document.querySelectorAll(".tab-ajuste");

const nuevoProdNombre = document.getElementById("nuevo-prod-nombre");
const nuevoProdPrecio = document.getElementById("nuevo-prod-precio");
const btnAgregarProducto = document.getElementById("btn-agregar-producto");
const listaGestionProductos = document.getElementById("lista-gestion-productos");
const msgTabProductos = document.getElementById("msg-tab-productos");

const listaStockInicial = document.getElementById("lista-stock-inicial");
const btnGuardarStockInicial = document.getElementById("btn-guardar-stock-inicial");
const msgTabStock = document.getElementById("msg-tab-stock");

const cuadreSaldoApp = document.getElementById("cuadre-saldo-app");
const cuadreDiferencia = document.getElementById("cuadre-diferencia");
const inputEfectivoReal = document.getElementById("input-efectivo-real");
const btnCalcularCuadre = document.getElementById("btn-calcular-cuadre");

const btnExportarExcel = document.getElementById("btn-exportar-excel");
const btnExportarJson = document.getElementById("btn-exportar-json");
const inputRestaurarJson = document.getElementById("input-restaurar-json");
const msgTabRespaldo = document.getElementById("msg-tab-respaldo");

const inputUmbralStockBajo = document.getElementById("input-umbral-stock-bajo");
const checkAlertaJueves = document.getElementById("check-alerta-jueves");
const checkAlertaViernes = document.getElementById("check-alerta-viernes");
const btnGuardarAlertas = document.getElementById("btn-guardar-alertas");
const msgTabAlertas = document.getElementById("msg-tab-alertas");

function activarTabAjuste(nombreTab) {
  tabsAjustes.forEach(function (t) {
    t.classList.toggle("activo", t.dataset.tab === nombreTab);
  });
  document.querySelectorAll(".contenido-tab-ajuste").forEach(function (sec) {
    sec.style.display = sec.id === "tab-" + nombreTab ? "block" : "none";
  });

  if (nombreTab === "productos") renderizarGestionProductos();
  if (nombreTab === "stock-inicial") renderizarStockInicial();
  if (nombreTab === "cuadre") actualizarCuadreCaja();
  if (nombreTab === "alertas") cargarFormularioAlertas();
}

function renderizarGestionProductos() {
  listaGestionProductos.innerHTML = PRODUCTOS.map(function (p, idx) {
    return '<li class="fila-ajuste-prod" data-idx="' + idx + '">' +
      '<span class="nombre-pedido-item">' + escaparTexto(p.nombre) + "</span>" +
      '<div class="controles-ajuste-prod">' +
        '<input type="number" min="0" class="input-precio-corto precio-edit-prod" value="' + (Number(p.precio) || 0) + '">' +
        '<button type="button" class="btn-secundario guardar-precio-prod" style="padding:6px 10px;">OK</button>' +
        '<button type="button" class="btn-quitar-item quitar-prod" title="Quitar marca">✕</button>' +
      "</div>" +
      "</li>";
  }).join("");

  listaGestionProductos.querySelectorAll(".fila-ajuste-prod").forEach(function (fila) {
    const idx = Number(fila.dataset.idx);
    const inputPrecio = fila.querySelector(".precio-edit-prod");
    const btnOk = fila.querySelector(".guardar-precio-prod");
    const btnQuitar = fila.querySelector(".quitar-prod");

    btnOk.addEventListener("click", function () {
      const nuevoPrecio = Math.max(0, Math.floor(Number(inputPrecio.value) || 0));
      PRODUCTOS[idx].precio = nuevoPrecio;
      guardarCatalogoProductos();
      mostrarInventario();
      msgTabProductos.style.display = "block";
      msgTabProductos.textContent = "Precio actualizado.";
    });

    btnQuitar.addEventListener("click", function () {
      if (!confirm("¿Quitar " + PRODUCTOS[idx].nombre + " de la lista?")) return;
      PRODUCTOS.splice(idx, 1);
      guardarCatalogoProductos();
      renderizarGestionProductos();
      mostrarInventario();
      msgTabProductos.style.display = "block";
      msgTabProductos.textContent = "Producto quitado.";
    });
  });
}

btnAgregarProducto.addEventListener("click", function () {
  const nombre = (nuevoProdNombre.value || "").trim();
  const precio = Math.floor(Number(nuevoProdPrecio.value) || 0);
  if (!nombre || precio <= 0) return;

  const idGenerado = nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString().slice(-4);
  PRODUCTOS.unshift({
    id: idGenerado,
    nombre: nombre,
    precio: precio
  });
  guardarCatalogoProductos();

  const inv = obtenerInventarioGuardado();
  inv[idGenerado] = 0;
  localStorage.setItem("inventario", JSON.stringify(inv));

  nuevoProdNombre.value = "";
  nuevoProdPrecio.value = "";
  renderizarGestionProductos();
  mostrarInventario();
  msgTabProductos.style.display = "block";
  msgTabProductos.textContent = "Marca agregada.";
});

function renderizarStockInicial() {
  const inv = obtenerInventarioGuardado();
  listaStockInicial.innerHTML = PRODUCTOS.map(function (p) {
    const actual = Number(inv[p.id]) || 0;
    return '<li class="fila-ajuste-prod" data-id="' + escaparTexto(p.id) + '">' +
      '<span class="nombre-pedido-item">' + escaparTexto(p.nombre) + "</span>" +
      '<input type="number" min="0" class="input-precio-corto stock-ini-input" value="' + actual + '">' +
      "</li>";
  }).join("");
}

btnGuardarStockInicial.addEventListener("click", function () {
  const inv = obtenerInventarioGuardado();
  listaStockInicial.querySelectorAll(".fila-ajuste-prod").forEach(function (fila) {
    const id = fila.dataset.id;
    const inp = fila.querySelector(".stock-ini-input");
    inv[id] = Math.max(0, Math.floor(Number(inp.value) || 0));
  });
  localStorage.setItem("inventario", JSON.stringify(inv));
  mostrarInventario();
  if (typeof actualizarPanelInicio === "function") actualizarPanelInicio();
  msgTabStock.style.display = "block";
  msgTabStock.textContent = "Stock inicial guardado.";
});

function actualizarCuadreCaja() {
  const saldoCalc = obtenerSaldoGlobal();
  cuadreSaldoApp.textContent = formatoPesos(saldoCalc);
  const real = Number(inputEfectivoReal.value);
  if (inputEfectivoReal.value === "" || isNaN(real)) {
    cuadreDiferencia.textContent = formatoPesos(0);
    return;
  }
  const dif = real - saldoCalc;
  const signo = dif > 0 ? "+" : "";
  cuadreDiferencia.textContent = signo + formatoPesos(dif);
}

btnCalcularCuadre.addEventListener("click", actualizarCuadreCaja);

function descargarArchivo(nombreArchivo, contenido, mimeType) {
  const blob = new Blob([contenido], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
}

function letraColumnaExcel(colIdxZeroBased) {
  let num = colIdxZeroBased + 1;
  let letra = "";
  while (num > 0) {
    const rem = (num - 1) % 26;
    letra = String.fromCharCode(65 + rem) + letra;
    num = Math.floor((num - 1) / 26);
  }
  return letra;
}

function convertirFechaIsoAExcelSerial(fechaISO) {
  const partes = String(fechaISO || "").split("-");
  if (partes.length !== 3) return fechaISO || "";
  const y = Number(partes[0]);
  const m = Number(partes[1]);
  const d = Number(partes[2]);
  if (!y || !m || !d) return fechaISO;
  const utcMs = Date.UTC(y, m - 1, d);
  const excelEpochUtcMs = Date.UTC(1899, 11, 30);
  return Math.round((utcMs - excelEpochUtcMs) / 86400000);
}

function exportarPlanillaCuadernoXlsx() {
  if (typeof XLSX === "undefined") {
    msgTabRespaldo.style.display = "block";
    msgTabRespaldo.textContent = "No se pudo cargar el generador .xlsx. Revisa tu conexión.";
    return;
  }

  const registros = obtenerRegistrosDias().slice().sort(function (a, b) {
    return String(a.fecha).localeCompare(String(b.fecha));
  });

  if (!registros.length) {
    msgTabRespaldo.style.display = "block";
    msgTabRespaldo.textContent = "Aún no hay días registrados para exportar.";
    return;
  }

  const primerPartes = parsearFechaPartes(registros[0].fecha);
  const tituloMes = primerPartes ? primerPartes.mesNombre.toUpperCase() : "PLANILLA";

  // Filas 1 y 2 vacías para mantener el encabezado en fila 3 y columnas en fila 4 como en la plantilla
  const fila1 = [];
  const fila2 = [];
  const fila3 = Array(66).fill(null);
  const fila4 = Array(66).fill(null);

  fila3[0] = tituloMes;
  fila4[0] = "Cigarros";
  fila4[1] = "Precio";

  // Crea una matriz de 39 filas (1..39) x 66 columnas
  const numFilas = Math.max(39, 4 + PRODUCTOS.length + 5);
  const matriz = Array.from({ length: numFilas }, function () {
    return Array(66).fill(null);
  });

  matriz[0] = fila1;
  matriz[1] = fila2;
  matriz[2] = fila3;
  matriz[3] = fila4;

  const filaInicioProd = 4; // Fila 5 en Excel (índice 4)
  const filaFinProd = filaInicioProd + PRODUCTOS.length - 1;

  PRODUCTOS.forEach(function (prod, pIdx) {
    const r = filaInicioProd + pIdx;
    matriz[r][0] = prod.nombre;
    matriz[r][1] = Number(prod.precio) || 0;
  });

  const filaTotalIdx = filaFinProd + 1;
  const filaSaldoAntIdx = filaTotalIdx + 2;
  const filaVentaHoyIdx = filaTotalIdx + 3;
  const filaGastosIdx = filaTotalIdx + 4;
  const filaSaldoTotIdx = filaTotalIdx + 5;

  matriz[filaTotalIdx][0] = "TOTAL";
  matriz[filaSaldoAntIdx][0] = "SALDO ANTERIOR";
  matriz[filaVentaHoyIdx][0] = "VENTA DE HOY";
  matriz[filaGastosIdx][0] = "GASTOS";
  matriz[filaSaldoTotIdx][0] = "SALDO TOTAL";

  let colCursor = 2; // Columna C (índice 2)
  let colStockAnterior = null;
  let colSaldoAnterior = null;

  registros.forEach(function (reg, dIdx) {
    if (colCursor + 1 >= 66) return;

    const pedidosDia = Array.isArray(reg.pedidos) ? reg.pedidos : [];
    const tienePedido = pedidosDia.length > 0;

    // Si hay pedido ese día, inserta columnas NUEVO PEDIDO y Nuevo Stock antes del día (como en la plantilla)
    if (tienePedido && colStockAnterior !== null) {
      const colPed = colCursor;
      const colNuevoStock = colCursor + 1;
      const letStockPrev = letraColumnaExcel(colStockAnterior);
      const letPed = letraColumnaExcel(colPed);
      const letNuevoStock = letraColumnaExcel(colNuevoStock);

      matriz[2][colPed] = "NUEVO PEDIDO";
      matriz[2][colNuevoStock] = "Nuevo Stock";

      const mapaPedidoProd = {};
      pedidosDia.forEach(function (ped) {
        (ped.items || []).forEach(function (it) {
          if (it.id) mapaPedidoProd[it.id] = (mapaPedidoProd[it.id] || 0) + (Number(it.cantidad) || 0);
        });
      });

      PRODUCTOS.forEach(function (prod, pIdx) {
        const r = filaInicioProd + pIdx;
        const cantPed = mapaPedidoProd[prod.id] || 0;
        matriz[r][colPed] = cantPed > 0 ? cantPed : null;
        matriz[r][colNuevoStock] = { f: letStockPrev + (r + 1) + "+" + letPed + (r + 1) };
      });

      colStockAnterior = colNuevoStock;
      colCursor += 2;
      if (colCursor + 1 >= 66) return;
    }

    const colStock = colCursor;
    const colVenta = colCursor + 1;
    const letStock = letraColumnaExcel(colStock);
    const letVenta = letraColumnaExcel(colVenta);

    matriz[2][colStock] = convertirFechaIsoAExcelSerial(reg.fecha);
    matriz[3][colStock] = "Stock";
    matriz[3][colVenta] = "Venta";

    const mapaVentasProd = {};
    (reg.ventas || []).forEach(function (v) {
      (v.items || []).forEach(function (it) {
        if (it.id) mapaVentasProd[it.id] = (mapaVentasProd[it.id] || 0) + (Number(it.cantidad) || 0);
      });
    });

    PRODUCTOS.forEach(function (prod, pIdx) {
      const r = filaInicioProd + pIdx;
      const stockCierre = reg.inventarioCierre && reg.inventarioCierre[prod.id] !== undefined
        ? Number(reg.inventarioCierre[prod.id]) || 0
        : 0;
      const vendidasReg = mapaVentasProd[prod.id] || 0;

      matriz[r][colStock] = stockCierre;

      if (dIdx === 0 || colStockAnterior === null) {
        matriz[r][colVenta] = vendidasReg;
      } else {
        const letPrev = letraColumnaExcel(colStockAnterior);
        matriz[r][colVenta] = {
          f: 'IF(' + letStock + (r + 1) + '="","",' + letPrev + (r + 1) + "-" + letStock + (r + 1) + ")"
        };
      }
    });

    // Fila TOTAL con SUMPRODUCT
    matriz[filaTotalIdx][colStock] = {
      f: 'IF(COUNT(' + letStock + (filaInicioProd + 1) + ":" + letStock + (filaFinProd + 1) + ')=0,"",SUMPRODUCT($B$' + (filaInicioProd + 1) + ":$B$" + (filaFinProd + 1) + "," + letVenta + (filaInicioProd + 1) + ":" + letVenta + (filaFinProd + 1) + "))"
    };

    // SALDO ANTERIOR
    if (dIdx === 0 || colSaldoAnterior === null) {
      const saldoInicialEstimado = obtenerSaldoGlobal() - registros.reduce(function (acc, itemDia) {
        const imp = itemDia.impactoSaldo !== undefined
          ? Number(itemDia.impactoSaldo) || 0
          : ((Number(itemDia.totalVendido) || 0) - (Number(itemDia.totalGastos) || 0));
        return acc + imp;
      }, 0);
      matriz[filaSaldoAntIdx][colStock] = saldoInicialEstimado;
    } else {
      const letSaldoPrev = letraColumnaExcel(colSaldoAnterior);
      matriz[filaSaldoAntIdx][colStock] = {
        f: 'IF(' + letSaldoPrev + (filaSaldoTotIdx + 1) + '=0,"",' + letSaldoPrev + (filaSaldoTotIdx + 1) + ")"
      };
    }

    // VENTA DE HOY
    matriz[filaVentaHoyIdx][colStock] = {
      f: 'IF(' + letStock + (filaTotalIdx + 1) + '=0,"",' + letStock + (filaTotalIdx + 1) + ")"
    };

    // GASTOS
    const gastosDia = Number(reg.totalGastos) || 0;
    matriz[filaGastosIdx][colStock] = gastosDia > 0 ? gastosDia : null;

    // SALDO TOTAL
    matriz[filaSaldoTotIdx][colStock] = {
      f: 'IF(' + letStock + (filaTotalIdx + 1) + '="","",' + letStock + (filaSaldoAntIdx + 1) + "+" + letStock + (filaVentaHoyIdx + 1) + "-" + letStock + (filaGastosIdx + 1) + ")"
    };

    colStockAnterior = colStock;
    colSaldoAnterior = colStock;
    colCursor += 2;
  });

  const ws = XLSX.utils.aoa_to_sheet(matriz);

  // Formato de fecha DD-MM-YYYY en las celdas de fecha de la fila 3
  for (let c = 0; c < 66; c++) {
    const val = matriz[2][c];
    if (typeof val === "number") {
      const addr = letraColumnaExcel(c) + "3";
      if (ws[addr]) {
        ws[addr].z = "dd-mm-yyyy";
      }
    }
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Hoja1");
  XLSX.writeFile(wb, "planilla-cigarros-yasna-" + fechaHoyISO() + ".xlsx");

  msgTabRespaldo.style.display = "block";
  msgTabRespaldo.textContent = "Planilla Excel (.xlsx) descargada.";
}

btnExportarExcel.addEventListener("click", exportarPlanillaCuadernoXlsx);

btnExportarJson.addEventListener("click", function () {
  const respaldo = {
    fechaRespaldo: fechaHoyISO(),
    saldoGlobal: obtenerSaldoGlobal(),
    inventario: obtenerInventarioGuardado(),
    registrosDias: obtenerRegistrosDias(),
    catalogoProductos: PRODUCTOS,
    ajustesApp: obtenerAjustesApp()
  };
  descargarArchivo("respaldo-control-cigarros-" + fechaHoyISO() + ".json", JSON.stringify(respaldo, null, 2), "application/json");
  msgTabRespaldo.style.display = "block";
  msgTabRespaldo.textContent = "Respaldo (.json) descargado.";
});

inputRestaurarJson.addEventListener("change", function (e) {
  const archivo = e.target.files && e.target.files[0];
  if (!archivo) return;
  const lector = new FileReader();
  lector.onload = function (ev) {
    try {
      const data = JSON.parse(String(ev.target.result || "{}"));
      if (data.saldoGlobal !== undefined) guardarSaldoGlobal(Number(data.saldoGlobal) || 0);
      if (data.inventario) localStorage.setItem("inventario", JSON.stringify(data.inventario));
      if (Array.isArray(data.registrosDias)) guardarRegistrosDias(data.registrosDias);
      if (Array.isArray(data.catalogoProductos) && data.catalogoProductos.length) {
        PRODUCTOS.length = 0;
        data.catalogoProductos.forEach(function (p) { PRODUCTOS.push(p); });
        guardarCatalogoProductos();
      }
      if (data.ajustesApp) guardarAjustesApp(data.ajustesApp);

      cargarSaldoGlobal();
      mostrarInventario();
      renderizarHistorial();
      msgTabRespaldo.style.display = "block";
      msgTabRespaldo.textContent = "Respaldo restaurado con éxito.";
    } catch (err) {
      msgTabRespaldo.style.display = "block";
      msgTabRespaldo.textContent = "No se pudo leer el archivo de respaldo.";
    }
  };
  lector.readAsText(archivo);
});

function cargarFormularioAlertas() {
  const aj = obtenerAjustesApp();
  inputUmbralStockBajo.value = Number(aj.umbralStockBajo) || 0;
  checkAlertaJueves.checked = Boolean(aj.recordarJueves);
  checkAlertaViernes.checked = Boolean(aj.recordarViernes);
}

btnGuardarAlertas.addEventListener("click", function () {
  const nuevos = {
    umbralStockBajo: Math.max(0, Math.floor(Number(inputUmbralStockBajo.value) || 0)),
    recordarJueves: Boolean(checkAlertaJueves.checked),
    recordarViernes: Boolean(checkAlertaViernes.checked)
  };
  guardarAjustesApp(nuevos);
  mostrarInventario();
  if (typeof actualizarPanelInicio === "function") actualizarPanelInicio();
  msgTabAlertas.style.display = "block";
  msgTabAlertas.textContent = "Ajustes guardados.";
});

tabsAjustes.forEach(function (tab) {
  tab.addEventListener("click", function () {
    activarTabAjuste(tab.dataset.tab);
  });
});

btnAbrirMenuAjustes.addEventListener("click", function () {
  msgTabProductos.style.display = "none";
  msgTabStock.style.display = "none";
  msgTabRespaldo.style.display = "none";
  msgTabAlertas.style.display = "none";
  appContenedor.classList.add("enfocando-modal");
  overlayAjustes.style.display = "flex";
  activarTabAjuste("productos");
});

function cerrarModalAjustes() {
  overlayAjustes.style.display = "none";
  appContenedor.classList.remove("enfocando-modal");
}

btnCerrarAjustes.addEventListener("click", cerrarModalAjustes);

// ===== Pantalla Historial =====
const contenedorHistorial = document.getElementById("contenedor-historial");
const btnModoBorrarDias = document.getElementById("btn-modo-borrar-dias");
const barraBorrarSeleccion = document.getElementById("barra-borrar-seleccion");
const contadorSeleccionados = document.getElementById("contador-seleccionados");
const btnEliminarSeleccionados = document.getElementById("btn-eliminar-seleccionados");

const overlayEdicionDia = document.getElementById("overlay-edicion-dia");
const tituloModalEdicion = document.getElementById("titulo-modal-edicion");
const grupoEditNombreGasto = document.getElementById("grupo-edit-nombre-gasto");
const editGastoNombre = document.getElementById("edit-gasto-nombre");
const editDiaFecha = document.getElementById("edit-dia-fecha");
const etiquetaEditMonto = document.getElementById("etiqueta-edit-monto");
const editDiaMonto = document.getElementById("edit-dia-monto");
const grupoEditProductosPedido = document.getElementById("grupo-edit-productos-pedido");
const listaEditProductosPedido = document.getElementById("lista-edit-productos-pedido");
const btnCerrarEdicionDia = document.getElementById("btn-cerrar-edicion-dia");
const btnCancelarEdicionDia = document.getElementById("btn-cancelar-edicion-dia");
const btnGuardarEdicionDia = document.getElementById("btn-guardar-edicion-dia");

let modoSeleccionBorrar = false;
let idsSeleccionados = new Set();
let recuadroEditActivoKey = null;
let contextoEdicion = null;
let itemsPedidoEdicion = [];

function actualizarBarraSeleccion() {
  if (!modoSeleccionBorrar) {
    barraBorrarSeleccion.style.display = "none";
    return;
  }
  barraBorrarSeleccion.style.display = "flex";
  contadorSeleccionados.textContent = idsSeleccionados.size + " seleccionados";
}

btnModoBorrarDias.addEventListener("click", function () {
  modoSeleccionBorrar = !modoSeleccionBorrar;
  if (!modoSeleccionBorrar) {
    idsSeleccionados.clear();
  }
  recuadroEditActivoKey = null;
  btnModoBorrarDias.classList.toggle("activo", modoSeleccionBorrar);
  btnModoBorrarDias.textContent = modoSeleccionBorrar ? "Listo" : "Editar";
  actualizarBarraSeleccion();
  renderizarHistorial();
});

btnEliminarSeleccionados.addEventListener("click", function () {
  if (!idsSeleccionados.size) return;
  if (!confirm("¿Eliminar los días seleccionados del historial? También se revertirá el stock al último día restante.")) return;

  const registros = obtenerRegistrosDias();
  let ajusteSaldo = 0;
  const restantes = [];

  registros.forEach(function (r) {
    const idR = r.id || r.fecha;
    if (idsSeleccionados.has(idR)) {
      const impactoDia = r.impactoSaldo !== undefined
        ? Number(r.impactoSaldo) || 0
        : ((Number(r.totalVendido) || 0) + (Number(r.totalIngresos) || 0) - (Number(r.totalGastos) || 0));
      ajusteSaldo += impactoDia;
    } else {
      restantes.push(r);
    }
  });

  guardarRegistrosDias(restantes);
  guardarSaldoGlobal(obtenerSaldoGlobal() - ajusteSaldo);

  // Revertir inventario al cierre del día más reciente que quede en el historial
  const ordenadosRestantes = restantes.slice().sort(function (a, b) {
    return String(a.fecha).localeCompare(String(b.fecha));
  });
  const invRevertido = {};
  PRODUCTOS.forEach(function (p) { invRevertido[p.id] = 0; });

  if (ordenadosRestantes.length > 0) {
    const ultimoDia = ordenadosRestantes[ordenadosRestantes.length - 1];
    if (ultimoDia.inventarioCierre && typeof ultimoDia.inventarioCierre === "object") {
      PRODUCTOS.forEach(function (p) {
        invRevertido[p.id] = Math.max(0, Number(ultimoDia.inventarioCierre[p.id]) || 0);
      });
    }
  }
  localStorage.setItem("inventario", JSON.stringify(invRevertido));

  cargarSaldoGlobal();
  mostrarInventario();

  idsSeleccionados.clear();
  modoSeleccionBorrar = false;
  btnModoBorrarDias.classList.remove("activo");
  btnModoBorrarDias.textContent = "Editar";
  actualizarBarraSeleccion();
  renderizarHistorial();
});

function recalcularMontoStockModal() {
  if (!contextoEdicion || contextoEdicion.tipo !== "stock") return;
  const totalCalc = itemsPedidoEdicion.reduce(function (acc, it) {
    const vend = Math.max(0, (Number(it.stockPrevio) || 0) - (Number(it.cantidad) || 0));
    return acc + vend * (Number(it.precio) || 0);
  }, 0);
  editDiaMonto.value = totalCalc;
}

function renderizarItemsEdicionPedido() {
  if (!itemsPedidoEdicion.length) {
    listaEditProductosPedido.innerHTML = '<p class="ayuda-texto">Sin productos en este pedido.</p>';
    return;
  }
  listaEditProductosPedido.innerHTML = itemsPedidoEdicion.map(function (item, idx) {
    return '<li class="fila-pedido-item" data-idx="' + idx + '">' +
      '<span class="nombre-pedido-item">' + escaparTexto(item.nombre) + "</span>" +
      '<div class="control">' +
        '<button type="button" class="boton-cant menos-ed">−</button>' +
        '<input type="number" min="0" class="cantidad cant-ed" value="' + item.cantidad + '">' +
        '<button type="button" class="boton-cant mas-ed">+</button>' +
      "</div>" +
      "</li>";
  }).join("");

  listaEditProductosPedido.querySelectorAll(".fila-pedido-item").forEach(function (fila) {
    const idx = Number(fila.dataset.idx);
    const input = fila.querySelector(".cant-ed");
    const btnMas = fila.querySelector(".mas-ed");
    const btnMenos = fila.querySelector(".menos-ed");

        btnMas.addEventListener("click", function () {
      itemsPedidoEdicion[idx].cantidad = (Number(itemsPedidoEdicion[idx].cantidad) || 0) + 1;
      recalcularMontoStockModal();
      renderizarItemsEdicionPedido();
    });

    btnMenos.addEventListener("click", function () {
      itemsPedidoEdicion[idx].cantidad = Math.max(0, (Number(itemsPedidoEdicion[idx].cantidad) || 0) - 1);
      recalcularMontoStockModal();
      renderizarItemsEdicionPedido();
    });

    input.addEventListener("input", function () {
      itemsPedidoEdicion[idx].cantidad = Math.max(0, Math.floor(Number(input.value) || 0));
      input.value = itemsPedidoEdicion[idx].cantidad;
      recalcularMontoStockModal();
    });
  });
}

function abrirModalEdicion(tipo, dia, indice) {
  contextoEdicion = { tipo: tipo, diaId: dia.id, indice: indice };
  editDiaFecha.value = dia.fecha || fechaHoyISO();
  grupoEditNombreGasto.style.display = "none";
  grupoEditProductosPedido.style.display = "none";
  itemsPedidoEdicion = [];

  if (tipo === "venta") {
    tituloModalEdicion.textContent = "Editar ventas del día";
    etiquetaEditMonto.textContent = "Total de ventas diario ($)";
    editDiaMonto.value = Number(dia.totalVendido) || 0;
  } else if (tipo === "gasto") {
    const gastosNormales = (dia.gastos || []).filter(function (g) { return !g.esPedido; });
    const gastoObj = gastosNormales[indice] || { detalle: "Gasto", monto: 0 };
    tituloModalEdicion.textContent = "Editar gasto";
    grupoEditNombreGasto.style.display = "block";
    editGastoNombre.value = gastoObj.detalle || "";
    etiquetaEditMonto.textContent = "Monto del gasto ($)";
    editDiaMonto.value = Number(gastoObj.monto) || 0;
  } else if (tipo === "pedido") {
    const pedidosArr = dia.pedidos || [];
    const pedidoObj = pedidosArr[indice] || { monto: 0, items: [] };
    tituloModalEdicion.textContent = "Editar pedido";
    etiquetaEditMonto.textContent = "Monto del pedido ($)";
    editDiaMonto.value = Number(pedidoObj.monto) || 0;
    grupoEditProductosPedido.style.display = "block";
    itemsPedidoEdicion = (pedidoObj.items || []).map(function (it) {
      return { id: it.id, nombre: it.nombre, cantidad: Number(it.cantidad) || 0 };
    });
    renderizarItemsEdicionPedido();  
  } else if (tipo === "ingreso") {
    const ingresosArr = dia.ingresos || [];
    const ingObj = ingresosArr[indice] || { detalle: "Ingreso", monto: 0 };
    tituloModalEdicion.textContent = "Editar ingreso";
    grupoEditNombreGasto.style.display = "block";
    editGastoNombre.value = ingObj.detalle || "";
    etiquetaEditMonto.textContent = "Monto del ingreso ($)";
    editDiaMonto.value = Number(ingObj.monto) || 0;
  } else if (tipo === "stock") {
    tituloModalEdicion.textContent = "Editar stock de cierre del día";
    etiquetaEditMonto.textContent = "Total vendido calculado ($)";
    const stockCierreActual = dia.inventarioCierre && typeof dia.inventarioCierre === "object"
      ? dia.inventarioCierre
      : obtenerInventarioGuardado();

    // Busca el stock de cierre del día anterior para calcular vendidas
    const ordenados = obtenerRegistrosDias().slice().sort(function (a, b) {
      return String(a.fecha).localeCompare(String(b.fecha));
    });
    const idxDia = ordenados.findIndex(function (r) { return (r.id || r.fecha) === (dia.id || dia.fecha); });
    const diaPrev = idxDia > 0 ? ordenados[idxDia - 1] : null;
    const stockPrev = diaPrev && diaPrev.inventarioCierre ? diaPrev.inventarioCierre : stockCierreActual;

    grupoEditProductosPedido.style.display = "block";
    itemsPedidoEdicion = PRODUCTOS.map(function (p) {
      const cierreVal = Math.max(0, Number(stockCierreActual[p.id]) || 0);
      const prevVal = Math.max(0, Number(stockPrev[p.id]) || cierreVal);
      return {
        id: p.id,
        nombre: p.nombre + " (Ayer: " + prevVal + ")",
        cantidad: cierreVal,
        stockPrevio: prevVal,
        precio: Number(p.precio) || 0
      };
    });

    const totalCalc = itemsPedidoEdicion.reduce(function (acc, it) {
      const vend = Math.max(0, (Number(it.stockPrevio) || 0) - (Number(it.cantidad) || 0));
      return acc + vend * (Number(it.precio) || 0);
    }, 0);
    editDiaMonto.value = totalCalc;
    renderizarItemsEdicionPedido();
  }

  appContenedor.classList.add("enfocando-modal");
  overlayEdicionDia.style.display = "flex";
}

function cerrarModalEdicionDia() {
  overlayEdicionDia.style.display = "none";
  appContenedor.classList.remove("enfocando-modal");
  contextoEdicion = null;
}

btnCerrarEdicionDia.addEventListener("click", cerrarModalEdicionDia);
btnCancelarEdicionDia.addEventListener("click", cerrarModalEdicionDia);

btnGuardarEdicionDia.addEventListener("click", function () {
  if (!contextoEdicion) return;
  const registros = obtenerRegistrosDias();
  const diaOrigen = registros.find(function (r) { return r.id === contextoEdicion.diaId; });
  if (!diaOrigen) return;

  if (!Array.isArray(diaOrigen.gastos)) diaOrigen.gastos = [];
  if (!Array.isArray(diaOrigen.pedidos)) diaOrigen.pedidos = [];

  const impactoOrigenAntes = Number(diaOrigen.impactoSaldo) || ((Number(diaOrigen.totalVendido) || 0) - (Number(diaOrigen.totalGastos) || 0));
  const nuevaFecha = editDiaFecha.value || diaOrigen.fecha;
  const nuevoMonto = Math.max(0, Math.floor(Number(editDiaMonto.value) || 0));
  const cambioDeDia = nuevaFecha !== diaOrigen.fecha;

  const diaDestino = cambioDeDia ? buscarOCrearDia(registros, nuevaFecha) : diaOrigen;
  const impactoDestinoAntes = cambioDeDia
    ? (Number(diaDestino.impactoSaldo) || ((Number(diaDestino.totalVendido) || 0) - (Number(diaDestino.totalGastos) || 0)))
    : 0;

  if (contextoEdicion.tipo === "venta") {
    if (cambioDeDia) {
      diaOrigen.totalVendido = 0;
      diaDestino.totalVendido = (Number(diaDestino.totalVendido) || 0) + nuevoMonto;
      if (Array.isArray(diaOrigen.ventas) && diaOrigen.ventas.length) {
        diaDestino.ventas = diaOrigen.ventas.concat(diaDestino.ventas || []);
        diaOrigen.ventas = [];
      }
    } else {
      diaOrigen.totalVendido = nuevoMonto;
    }
  } else if (contextoEdicion.tipo === "gasto") {
    const gastosNormales = diaOrigen.gastos.filter(function (g) { return !g.esPedido; });
    const objetivo = gastosNormales[contextoEdicion.indice];
    if (objetivo) {
      objetivo.detalle = (editGastoNombre.value || "").trim() || "Gasto";
      objetivo.monto = nuevoMonto;
      if (cambioDeDia) {
        diaOrigen.gastos = diaOrigen.gastos.filter(function (g) { return g !== objetivo; });
        diaDestino.gastos.unshift(objetivo);
      }
    }
  } else if (contextoEdicion.tipo === "pedido") {
    const pedidoObj = diaOrigen.pedidos[contextoEdicion.indice];
    if (pedidoObj) {
      const montoAnteriorPed = Number(pedidoObj.monto) || 0;
      const itemsAnteriores = pedidoObj.items || [];
      const inv = obtenerInventarioGuardado();

      const mapaAnt = {};
      itemsAnteriores.forEach(function (it) { mapaAnt[it.id] = Number(it.cantidad) || 0; });
      const mapaNue = {};
      itemsPedidoEdicion.forEach(function (it) { mapaNue[it.id] = Number(it.cantidad) || 0; });

      const todosIds = new Set(Object.keys(mapaAnt).concat(Object.keys(mapaNue)));
      todosIds.forEach(function (idProd) {
        const diffUnidades = (mapaNue[idProd] || 0) - (mapaAnt[idProd] || 0);
        inv[idProd] = Math.max(0, (Number(inv[idProd]) || 0) + diffUnidades);
      });
      localStorage.setItem("inventario", JSON.stringify(inv));

      pedidoObj.monto = nuevoMonto;
      pedidoObj.fecha = nuevaFecha;
      pedidoObj.items = itemsPedidoEdicion.filter(function (it) { return it.cantidad > 0; });

      const idxGasto = diaOrigen.gastos.findIndex(function (g) {
        return g.pedidoId === pedidoObj.id || (g.esPedido && Number(g.monto) === montoAnteriorPed);
      });
      let gastoAsociado = idxGasto >= 0 ? diaOrigen.gastos[idxGasto] : null;

      if (gastoAsociado) {
        gastoAsociado.monto = nuevoMonto;
        if (cambioDeDia) {
          diaOrigen.gastos.splice(idxGasto, 1);
          diaDestino.gastos.unshift(gastoAsociado);
        }
      } else if (nuevoMonto > 0) {
        diaDestino.gastos.unshift({
          id: "gasto-ped-" + (pedidoObj.id || Date.now()),
          detalle: "Pedido de mercadería",
          monto: nuevoMonto,
          esPedido: true,
          pedidoId: pedidoObj.id
        });
      }

      if (cambioDeDia) {
        diaOrigen.pedidos.splice(contextoEdicion.indice, 1);
        diaDestino.pedidos.unshift(pedidoObj);
      }
    }
  } else if (contextoEdicion.tipo === "ingreso") {
    if (!Array.isArray(diaOrigen.ingresos)) diaOrigen.ingresos = [];
    const objetivo = diaOrigen.ingresos[contextoEdicion.indice];
    if (objetivo) {
      objetivo.detalle = (editGastoNombre.value || "").trim() || "Ingreso";
      objetivo.monto = nuevoMonto;
      if (cambioDeDia) {
        diaOrigen.ingresos = diaOrigen.ingresos.filter(function (g) { return g !== objetivo; });
        if (!Array.isArray(diaDestino.ingresos)) diaDestino.ingresos = [];
        diaDestino.ingresos.unshift(objetivo);
      }
    }
  } else if (contextoEdicion.tipo === "stock") {
    const nuevoCierre = Object.assign({}, diaOrigen.inventarioCierre || {});
    const detalleVendidosEdit = [];
    let sumaVentasEdit = 0;

    itemsPedidoEdicion.forEach(function (it) {
      const cierreNuevo = Math.max(0, Math.floor(Number(it.cantidad) || 0));
      const prevVal = Math.max(0, Number(it.stockPrevio) || 0);
      nuevoCierre[it.id] = cierreNuevo;

      const vend = Math.max(0, prevVal - cierreNuevo);
      const precioProd = Number(it.precio) || 0;
      if (vend > 0) {
        sumaVentasEdit += vend * precioProd;
        detalleVendidosEdit.push({
          id: it.id,
          nombre: it.nombre.split(" (Ayer:")[0],
          cantidad: vend,
          subtotal: vend * precioProd
        });
      }
    });

    diaOrigen.inventarioCierre = nuevoCierre;
    diaOrigen.totalVendido = sumaVentasEdit;
    diaOrigen.ventas = sumaVentasEdit > 0
      ? [{ id: "venta-edit-" + Date.now(), monto: sumaVentasEdit, items: detalleVendidosEdit }]
      : [];

    // Si este día es el último en orden cronológico, actualiza también el inventario vigente
    const ordenadosTrasGuardar = registros.slice().sort(function (a, b) {
      return String(a.fecha).localeCompare(String(b.fecha));
    });
    const ultimo = ordenadosTrasGuardar[ordenadosTrasGuardar.length - 1];
    if (ultimo && (ultimo.id || ultimo.fecha) === (diaOrigen.id || diaOrigen.fecha)) {
      localStorage.setItem("inventario", JSON.stringify(nuevoCierre));
    }
  }

  recalcularTotalesDia(diaOrigen);
  if (cambioDeDia) recalcularTotalesDia(diaDestino);

  const registrosLimpios = registros.filter(function (d) {
    return (Number(d.totalVendido) || 0) > 0 ||
      (Array.isArray(d.gastos) && d.gastos.length > 0) ||
      (Array.isArray(d.pedidos) && d.pedidos.length > 0) ||
      (Array.isArray(d.ingresos) && d.ingresos.length > 0);
  });

  const deltaOrigen = (Number(diaOrigen.impactoSaldo) || 0) - impactoOrigenAntes;
  const deltaDestino = cambioDeDia ? ((Number(diaDestino.impactoSaldo) || 0) - impactoDestinoAntes) : 0;

  guardarSaldoGlobal(obtenerSaldoGlobal() + deltaOrigen + deltaDestino);
  guardarRegistrosDias(registrosLimpios);

  cargarSaldoGlobal();
  mostrarInventario();
  cerrarModalEdicionDia();
  renderizarHistorial();
});

function construirAgrupacionAnioMes(registrosOrdenados) {
  const gruposAnio = [];
  let anioActual = null;
  let mesActual = null;

  registrosOrdenados.forEach(function (reg) {
    const partes = parsearFechaPartes(reg.fecha) || {
      anio: "Sin año",
      mesNombre: "Sin mes",
      diaDosDigitos: "--"
    };

    if (!anioActual || anioActual.anio !== partes.anio) {
      anioActual = { anio: partes.anio, meses: [] };
      gruposAnio.push(anioActual);
      mesActual = null;
    }

    if (!mesActual || mesActual.mesNombre !== partes.mesNombre) {
      mesActual = { mesNombre: partes.mesNombre, dias: [] };
      anioActual.meses.push(mesActual);
    }

    mesActual.dias.push({
      reg: reg,
      diaDosDigitos: partes.diaDosDigitos
    });
  });

  return gruposAnio;
}

function renderizarHistorial() {
  const registros = obtenerRegistrosDias().slice().sort(function (a, b) {
    return String(b.fecha).localeCompare(String(a.fecha));
  });

  if (!registros.length) {
    barraBorrarSeleccion.style.display = "none";
    contenedorHistorial.innerHTML = '<p class="aviso">Aún no hay días registrados.</p>';
    return;
  }

  const gruposAnio = construirAgrupacionAnioMes(registros);

  const htmlAnios = gruposAnio.map(function (grupoA) {
    const htmlMeses = grupoA.meses.map(function (grupoM) {
      const htmlDias = grupoM.dias.map(function (entrada) {
        const reg = entrada.reg;
        const idReg = reg.id || reg.fecha;
        const vendido = Number(reg.totalVendido) || 0;
        const gastosTodos = Array.isArray(reg.gastos) ? reg.gastos : [];
        const gastosNormales = gastosTodos.filter(function (g) { return !g.esPedido; });
        const pedidos = Array.isArray(reg.pedidos) ? reg.pedidos : [];

        const totalGastosNormales = gastosNormales.reduce(function (acc, g) {
          return acc + (Number(g.monto) || 0);
        }, 0);

        const totalPedidos = pedidos.reduce(function (acc, p) {
          return acc + (Number(p.monto) || 0);
        }, 0);

        const totalGastosDia = reg.totalGastos !== undefined
          ? Number(reg.totalGastos) || 0
          : (totalGastosNormales + totalPedidos);

        const saldoFinalDiario = reg.impactoSaldo !== undefined
          ? Number(reg.impactoSaldo) || 0
          : (vendido - totalGastosDia);

        const bloqueAzulHtml = pedidos.map(function (ped, i) {
          const keyAzul = idReg + ":pedido:" + i;
          const mostrarBtnAzul = recuadroEditActivoKey === keyAzul;
          return '<div class="caja-mov-color caja-mov-azul" data-mov-key="' + escaparTexto(keyAzul) + '" data-tipo="pedido" data-dia-id="' + escaparTexto(idReg) + '" data-idx="' + i + '">' +
            '<div class="fila-mov-principal">' +
              '<span class="titulo-mov-color">Nuevo Pedido</span>' +
              '<span class="monto-mov-color">-' + formatoPesos(Number(ped.monto) || 0) + "</span>" +
            "</div>" +
            (mostrarBtnAzul
              ? '<div class="barra-editar-mov"><button type="button" class="btn-editar-mov" data-tipo="pedido" data-dia-id="' + escaparTexto(idReg) + '" data-idx="' + i + '">✏️ Editar pedido</button></div>'
              : "") +
          "</div>";
        }).join("");

        const bloqueRojoHtml = gastosNormales.map(function (g, i) {
          const keyRojo = idReg + ":gasto:" + i;
          const mostrarBtnRojo = recuadroEditActivoKey === keyRojo;
          return '<div class="caja-mov-color caja-mov-rojo" data-mov-key="' + escaparTexto(keyRojo) + '" data-tipo="gasto" data-dia-id="' + escaparTexto(idReg) + '" data-idx="' + i + '">' +
            '<div class="fila-mov-principal">' +
              '<span class="titulo-mov-color">' + escaparTexto(g.detalle || "Gasto") + "</span>" +
              '<span class="monto-mov-color">-' + formatoPesos(Number(g.monto) || 0) + "</span>" +
            "</div>" +
            (mostrarBtnRojo
              ? '<div class="barra-editar-mov"><button type="button" class="btn-editar-mov" data-tipo="gasto" data-dia-id="' + escaparTexto(idReg) + '" data-idx="' + i + '">✏️ Editar gasto</button></div>'
              : "") +
          "</div>";
        }).join("");

        let bloqueVerdeHtml = "";
        if (vendido > 0) {
          const keyVerde = idReg + ":venta:0";
          const mostrarBtnVerde = recuadroEditActivoKey === keyVerde;

          bloqueVerdeHtml =
            '<div class="caja-mov-color caja-mov-verde" data-mov-key="' + escaparTexto(keyVerde) + '" data-tipo="venta" data-dia-id="' + escaparTexto(idReg) + '" data-idx="0">' +
              '<div class="fila-mov-principal">' +
                '<span class="titulo-mov-color">Total ventas del día</span>' +
                '<span class="monto-mov-color">' + formatoPesos(vendido) + "</span>" +
              "</div>" +
              (mostrarBtnVerde
                ? '<div class="barra-editar-mov"><button type="button" class="btn-editar-mov" data-tipo="venta" data-dia-id="' + escaparTexto(idReg) + '" data-idx="0">✏️ Editar ventas del día</button></div>'
                : "") +
            "</div>";
        }

        const ingresos = Array.isArray(reg.ingresos) ? reg.ingresos : [];
        const bloqueIngresoHtml = ingresos.map(function (ing, i) {
          const keyIng = idReg + ":ingreso:" + i;
          const mostrarBtnIng = recuadroEditActivoKey === keyIng;
          return '<div class="caja-mov-color caja-mov-ingreso" data-mov-key="' + escaparTexto(keyIng) + '" data-tipo="ingreso" data-dia-id="' + escaparTexto(idReg) + '" data-idx="' + i + '">' +
            '<div class="fila-mov-principal">' +
              '<span class="titulo-mov-color">' + escaparTexto(ing.detalle || "Ingreso") + "</span>" +
              '<span class="monto-mov-color">+' + formatoPesos(Number(ing.monto) || 0) + "</span>" +
            "</div>" +
            (mostrarBtnIng
              ? '<div class="barra-editar-mov"><button type="button" class="btn-editar-mov" data-tipo="ingreso" data-dia-id="' + escaparTexto(idReg) + '" data-idx="' + i + '">✏️ Editar ingreso</button></div>'
              : "") +
          "</div>";
        }).join("");

        const stockCierreObj = reg.inventarioCierre && typeof reg.inventarioCierre === "object"
          ? reg.inventarioCierre
          : null;
        let bloqueMoradoHtml = "";
        if (stockCierreObj) {
          const keyMorada = idReg + ":stock:0";
          const expandidoStock = recuadroEditActivoKey === keyMorada;
          const totalCajetillasDia = PRODUCTOS.reduce(function (acc, p) {
            return acc + (Number(stockCierreObj[p.id]) || 0);
          }, 0);
          const detalleLineasStock = PRODUCTOS.map(function (p) {
            const cantProd = Number(stockCierreObj[p.id]) || 0;
            return '<li class="fila-stock-cierre-dia">' +
              "<span>" + escaparTexto(p.nombre) + "</span>" +
              "<strong>" + cantProd + "</strong>" +
              "</li>";
          }).join("");

          bloqueMoradoHtml =
            '<div class="caja-mov-color caja-mov-morada" data-mov-key="' + escaparTexto(keyMorada) + '" data-tipo="stock" data-dia-id="' + escaparTexto(idReg) + '" data-idx="0">' +
              '<div class="fila-mov-principal">' +
                '<span class="titulo-mov-color">Stock de cierre del día</span>' +
                '<span class="monto-mov-color">' + totalCajetillasDia + " un.</span>" +
              "</div>" +
              (expandidoStock
                ? '<ul class="lista-stock-cierre-dia">' + detalleLineasStock + "</ul>" +
                  '<div class="barra-editar-mov"><button type="button" class="btn-editar-mov" data-tipo="stock" data-dia-id="' + escaparTexto(idReg) + '" data-idx="0">✏️ Editar stock</button></div>'
                : "") +
            "</div>";
        }

        const checkedAttr = idsSeleccionados.has(idReg) ? "checked" : "";
        const checkboxHtml = modoSeleccionBorrar
          ? '<input type="checkbox" class="check-borrar-dia" data-id="' + escaparTexto(idReg) + '" ' + checkedAttr + ">"
          : "";

        return '<article class="tarjeta-dia" data-id="' + escaparTexto(idReg) + '">' +
          '<div class="cabecera-dia-wrap">' +
            checkboxHtml +
            '<button type="button" class="cabecera-dia">' +
              '<div class="dia-izq-circulo">' +
                '<span class="circulo-dia">' + escaparTexto(entrada.diaDosDigitos) + "</span>" +
                '<span class="etiqueta-saldo-diario">Saldo Final diario</span>' +
              "</div>" +
              '<span class="monto-saldo-diario">' + formatoPesos(saldoFinalDiario) + "</span>" +
            "</button>" +
          "</div>" +
          '<div class="detalle-dia">' +
            bloqueAzulHtml +
            bloqueRojoHtml +
            bloqueVerdeHtml +
            bloqueIngresoHtml +
            bloqueMoradoHtml +
          "</div>" +
          "</article>";
      }).join("");

      return '<div class="grupo-mes">' +
        '<h3 class="titulo-mes">' + escaparTexto(grupoM.mesNombre) + "</h3>" +
        '<div class="lista-historial">' + htmlDias + "</div>" +
        "</div>";
    }).join("");

    return '<section class="grupo-anio">' +
      '<h2 class="titulo-anio-fijo">' + escaparTexto(grupoA.anio) + "</h2>" +
      htmlMeses +
      "</section>";
  }).join("");

  contenedorHistorial.innerHTML = htmlAnios;

  contenedorHistorial.querySelectorAll(".cabecera-dia").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (modoSeleccionBorrar) return;
      const tarjeta = btn.closest(".tarjeta-dia");
      if (tarjeta) {
        const vaACerrar = tarjeta.classList.contains("abierto");
        tarjeta.classList.toggle("abierto");
        if (vaACerrar) {
          recuadroEditActivoKey = null;
          renderizarHistorial();
          const reapertura = contenedorHistorial.querySelector('.tarjeta-dia[data-id="' + tarjeta.dataset.id + '"]');
          if (reapertura) reapertura.classList.remove("abierto");
        }
      }
    });
  });

  contenedorHistorial.querySelectorAll(".caja-mov-color").forEach(function (caja) {
    caja.addEventListener("click", function (e) {
      if (e.target.closest(".btn-editar-mov")) return;
      const key = caja.dataset.movKey;
      const diaId = caja.dataset.diaId;
      recuadroEditActivoKey = recuadroEditActivoKey === key ? null : key;
      renderizarHistorial();
      const tarjeta = contenedorHistorial.querySelector('.tarjeta-dia[data-id="' + diaId + '"]');
      if (tarjeta) tarjeta.classList.add("abierto");
    });
  });

  contenedorHistorial.querySelectorAll(".btn-editar-mov").forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      const tipo = btn.dataset.tipo;
      const diaId = btn.dataset.diaId;
      const idx = Number(btn.dataset.idx) || 0;
      const dia = obtenerRegistrosDias().find(function (r) { return (r.id || r.fecha) === diaId; });
      if (dia) {
        abrirModalEdicion(tipo, dia, idx);
      }
    });
  });

  contenedorHistorial.querySelectorAll(".check-borrar-dia").forEach(function (chk) {
    chk.addEventListener("change", function () {
      const id = chk.dataset.id;
      if (chk.checked) {
        idsSeleccionados.add(id);
      } else {
        idsSeleccionados.delete(id);
      }
      actualizarBarraSeleccion();
    });
  });
}

// ===== Arranque =====
cargarCatalogoProductos();
actualizarSaludoSegunHora();
cargarSaldoGlobal();
mostrarInventario();
irAPantalla(1);

// ===== Carga del panel de Inicio (estilos + mensajes + gráfico) =====
(function () {
  const estilos = document.createElement("link");
  estilos.rel = "stylesheet";
  estilos.href = "css/inicio.css";
  document.head.appendChild(estilos);

  const script = document.createElement("script");
  script.src = "js/panel-inicio.js";
  script.onload = function () {
    actualizarSaludoSegunHora();
    if (typeof actualizarPanelInicio === "function") {
      actualizarPanelInicio();
    }
  };
  document.body.appendChild(script);
})();