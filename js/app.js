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

function fechaHoyISO() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return anio + "-" + mes + "-" + dia;
}

function actualizarSaludoSegunHora() {
  const saludoElem = document.getElementById("saludo-tiempo");
  if (!saludoElem) return;
  const hora = new Date().getHours();
  if (hora < 12) {
    saludoElem.textContent = "Buenos días,";
  } else if (hora < 20) {
    saludoElem.textContent = "Buenas tardes,";
  } else {
    saludoElem.textContent = "Buenas noches,";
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
  return dia;
}

function recalcularTotalesDia(dia) {
  const vendido = Number(dia.totalVendido) || 0;
  const totalGastos = (Array.isArray(dia.gastos) ? dia.gastos : []).reduce(function (acc, g) {
    return acc + (Number(g.monto) || 0);
  }, 0);
  dia.totalGastos = totalGastos;
  dia.impactoSaldo = vendido - totalGastos;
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
  lista.innerHTML = PRODUCTOS.map(function (p) {
    const stock = inv[p.id] || 0;
    return '<li class="fila">' +
      '<span class="nombre">' + escaparTexto(p.nombre) + "</span>" +
      '<span class="precio">' + formatoPesos(p.precio) + " · Stock: " + stock + "</span>" +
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
  const estaAbierto = panelPedido.style.display === "block";
  if (estaAbierto) {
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
  const estaAbierto = panelGasto.style.display === "block";
  if (estaAbierto) {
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

// ===== Pantalla Registro =====
const listaRegistro = document.getElementById("lista-registro");
const totalVendidoElem = document.getElementById("total-vendido");
const resumenRegistroElem = document.getElementById("resumen-registro");
const fechaRegistroInput = document.getElementById("fecha-registro");
const btnGuardar = document.getElementById("btn-guardar");
const mensajeGuardado = document.getElementById("mensaje-guardado");

let cantidadesVendidas = {};

function calcularTotalVendidoRegistro() {
  let total = 0;
  PRODUCTOS.forEach(function (producto) {
    const cant = Number(cantidadesVendidas[producto.id]) || 0;
    total += cant * producto.precio;
  });
  return total;
}

function actualizarTotalRegistroUI() {
  const total = calcularTotalVendidoRegistro();
  totalVendidoElem.textContent = formatoPesos(total);
  resumenRegistroElem.textContent = "Total a sumar del día: " + formatoPesos(total);
}

function fijarCantidadVendida(productoId, inputElem, nuevoValor) {
  const texto = String(nuevoValor ?? "").trim();
  if (texto === "") {
    cantidadesVendidas[productoId] = 0;
    inputElem.value = "";
    actualizarTotalRegistroUI();
    return;
  }
  const limpio = Math.max(0, Math.floor(Number(texto) || 0));
  cantidadesVendidas[productoId] = limpio;
  inputElem.value = limpio === 0 ? "" : String(limpio);
  actualizarTotalRegistroUI();
}

function renderizarListaRegistro() {
  listaRegistro.innerHTML = PRODUCTOS.map(function (producto) {
    return '<li class="fila" data-id="' + escaparTexto(producto.id) + '">' +
      '<div class="nombre">' +
        "<div>" +
          "<div>" + escaparTexto(producto.nombre) + "</div>" +
          '<small class="precio">' + formatoPesos(producto.precio) + "</small>" +
        "</div>" +
      "</div>" +
      '<div class="control">' +
        '<button type="button" class="boton-cant menos">−</button>' +
        '<input type="number" min="0" class="cantidad" value="" placeholder="0">' +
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
      const actual = Number(inputCantidad.value) || 0;
      fijarCantidadVendida(productoId, inputCantidad, actual + 1);
    });

    btnMenos.addEventListener("click", function () {
      const actual = Number(inputCantidad.value) || 0;
      fijarCantidadVendida(productoId, inputCantidad, Math.max(0, actual - 1));
    });

    inputCantidad.addEventListener("input", function () {
      fijarCantidadVendida(productoId, inputCantidad, inputCantidad.value);
    });
  });
}

function inicializarRegistro() {
  cantidadesVendidas = {};
  fechaRegistroInput.value = fechaHoyISO();
  mensajeGuardado.style.display = "none";
  renderizarListaRegistro();
  actualizarTotalRegistroUI();
}

btnGuardar.addEventListener("click", function () {
  const fechaElegida = fechaRegistroInput.value || fechaHoyISO();
  const totalVendidoHoy = calcularTotalVendidoRegistro();

  const inv = obtenerInventarioGuardado();
  const detalleVendidos = [];
  PRODUCTOS.forEach(function (p) {
    const vendidas = Number(cantidadesVendidas[p.id]) || 0;
    if (vendidas > 0) {
      detalleVendidos.push({ id: p.id, nombre: p.nombre, cantidad: vendidas, subtotal: vendidas * p.precio });
    }
    const stockActual = Number(inv[p.id]) || 0;
    inv[p.id] = Math.max(0, stockActual - vendidas);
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

  cantidadesVendidas = {};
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

// ===== Pantalla Historial =====
const appContenedor = document.querySelector(".app");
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
let recuadroEditActivoKey = null; // guarda qué recuadro tiene visible su botón de editar
let contextoEdicion = null; // { tipo: 'venta'|'gasto'|'pedido', diaId, indice }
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
  if (!confirm("¿Eliminar los días seleccionados del historial?")) return;

  const registros = obtenerRegistrosDias();
  const restantes = registros.filter(function (r) {
    return !idsSeleccionados.has(r.id);
  });
  guardarRegistrosDias(restantes);
  idsSeleccionados.clear();
  modoSeleccionBorrar = false;
  btnModoBorrarDias.classList.remove("activo");
  btnModoBorrarDias.textContent = "Editar";
  actualizarBarraSeleccion();
  renderizarHistorial();
});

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
      renderizarItemsEdicionPedido();
    });

    btnMenos.addEventListener("click", function () {
      itemsPedidoEdicion[idx].cantidad = Math.max(0, (Number(itemsPedidoEdicion[idx].cantidad) || 0) - 1);
      renderizarItemsEdicionPedido();
    });

    input.addEventListener("input", function () {
      itemsPedidoEdicion[idx].cantidad = Math.max(0, Math.floor(Number(input.value) || 0));
      input.value = itemsPedidoEdicion[idx].cantidad;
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
  const dia = registros.find(function (r) { return r.id === contextoEdicion.diaId; });
  if (!dia) return;

  if (!Array.isArray(dia.gastos)) dia.gastos = [];
  if (!Array.isArray(dia.pedidos)) dia.pedidos = [];

  const impactoAnterior = Number(dia.impactoSaldo) || ((Number(dia.totalVendido) || 0) - (Number(dia.totalGastos) || 0));
  const nuevaFecha = editDiaFecha.value || dia.fecha;
  const nuevoMonto = Math.max(0, Math.floor(Number(editDiaMonto.value) || 0));

  if (contextoEdicion.tipo === "venta") {
    dia.totalVendido = nuevoMonto;
  } else if (contextoEdicion.tipo === "gasto") {
    const gastosNormales = dia.gastos.filter(function (g) { return !g.esPedido; });
    const objetivo = gastosNormales[contextoEdicion.indice];
    if (objetivo) {
      objetivo.detalle = (editGastoNombre.value || "").trim() || "Gasto";
      objetivo.monto = nuevoMonto;
    }
  } else if (contextoEdicion.tipo === "pedido") {
    const pedidoObj = dia.pedidos[contextoEdicion.indice];
    if (pedidoObj) {
      const montoAnteriorPed = Number(pedidoObj.monto) || 0;
      const itemsAnteriores = pedidoObj.items || [];
      const inv = obtenerInventarioGuardado();

      // Ajustar stock según diferencia de unidades por producto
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

      // Sincronizar gasto asociado al pedido
      const gastoAsociado = dia.gastos.find(function (g) {
        return g.pedidoId === pedidoObj.id || (g.esPedido && Number(g.monto) === montoAnteriorPed);
      });
      if (gastoAsociado) {
        gastoAsociado.monto = nuevoMonto;
      } else if (nuevoMonto > 0) {
        dia.gastos.unshift({
          id: "gasto-ped-" + (pedidoObj.id || Date.now()),
          detalle: "Pedido de mercadería",
          monto: nuevoMonto,
          esPedido: true,
          pedidoId: pedidoObj.id
        });
      }
    }
  }

  dia.fecha = nuevaFecha;
  recalcularTotalesDia(dia);

  const impactoNuevo = Number(dia.impactoSaldo) || 0;
  guardarSaldoGlobal(obtenerSaldoGlobal() + (impactoNuevo - impactoAnterior));
  guardarRegistrosDias(registros);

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

        // 1. Recuadro AZUL (solo si se hizo pedido)
        let bloqueAzulHtml = "";
        if (pedidos.length > 0) {
          const keyAzul = idReg + ":pedido:0";
          const mostrarBtnAzul = recuadroEditActivoKey === keyAzul;
          const subitemsPed = pedidos.map(function (ped) {
            const listaProd = (ped.items || []).map(function (it) {
              return escaparTexto(it.nombre) + " (" + it.cantidad + ")";
            }).join(", ");
            return '<div class="fila-submov"><span>' + (listaProd || "Pedido") + "</span><span>-" + formatoPesos(Number(ped.monto) || 0) + "</span></div>";
          }).join("");

          bloqueAzulHtml =
            '<div class="caja-mov-color caja-mov-azul" data-mov-key="' + escaparTexto(keyAzul) + '" data-tipo="pedido" data-dia-id="' + escaparTexto(idReg) + '" data-idx="0">' +
              '<div class="fila-mov-principal">' +
                '<span class="titulo-mov-color">Pedido</span>' +
                '<span class="monto-mov-color">-' + formatoPesos(totalPedidos) + "</span>" +
              "</div>" +
              '<div class="sublista-mov">' + subitemsPed + "</div>" +
              (mostrarBtnAzul
                ? '<div class="barra-editar-mov"><button type="button" class="btn-editar-mov" data-tipo="pedido" data-dia-id="' + escaparTexto(idReg) + '" data-idx="0">✏️ Editar pedido</button></div>'
                : "") +
            "</div>";
        }

        // 2. Recuadro ROJO (solo si hubo gastos normales)
        let bloqueRojoHtml = "";
        if (gastosNormales.length > 0) {
          const keyRojo = idReg + ":gasto:0";
          const mostrarBtnRojo = recuadroEditActivoKey === keyRojo;
          const subitemsGasto = gastosNormales.map(function (g) {
            return '<div class="fila-submov"><span>' + escaparTexto(g.detalle || "Gasto") + "</span><span>-" + formatoPesos(Number(g.monto) || 0) + "</span></div>";
          }).join("");

          bloqueRojoHtml =
            '<div class="caja-mov-color caja-mov-rojo" data-mov-key="' + escaparTexto(keyRojo) + '" data-tipo="gasto" data-dia-id="' + escaparTexto(idReg) + '" data-idx="0">' +
              '<div class="fila-mov-principal">' +
                '<span class="titulo-mov-color">Gastos</span>' +
                '<span class="monto-mov-color">-' + formatoPesos(totalGastosNormales) + "</span>" +
              "</div>" +
              '<div class="sublista-mov">' + subitemsGasto + "</div>" +
              (mostrarBtnRojo
                ? '<div class="barra-editar-mov"><button type="button" class="btn-editar-mov" data-tipo="gasto" data-dia-id="' + escaparTexto(idReg) + '" data-idx="0">✏️ Editar gasto</button></div>'
                : "") +
            "</div>";
        }

        // 3. Recuadro VERDE (solo si hubo ventas)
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

  // Tocar cabecera del día: despliega/oculta recuadros del día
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

  // Tocar un recuadro de color (azul, rojo o verde): muestra u oculta su botón de editar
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

  // Botón editar dentro del recuadro elegido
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

  // Checkboxes para borrar días seleccionados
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
actualizarSaludoSegunHora();
cargarSaldoGlobal();
mostrarInventario();
irAPantalla(1);