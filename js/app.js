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

function capitalizar(texto) {
  if (!texto) return "";
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Formato: "Martes 8 de Diciembre, 2026"
function formatearFechaLarga(fechaISO) {
  const partes = String(fechaISO || "").split("-");
  if (partes.length !== 3) return fechaISO || "";
  const anio = Number(partes[0]);
  const mes = Number(partes[1]) - 1;
  const dia = Number(partes[2]);
  const fecha = new Date(anio, mes, dia);
  if (isNaN(fecha.getTime())) return fechaISO;

  const diasSemana = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const meses = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
  ];

  const nombreDia = diasSemana[fecha.getDay()];
  const nombreMes = meses[fecha.getMonth()];
  return nombreDia + " " + fecha.getDate() + " de " + nombreMes + ", " + fecha.getFullYear();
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
  if (!Array.isArray(dia.gastos)) dia.gastos = [];
  if (!Array.isArray(dia.pedidos)) dia.pedidos = [];
  return dia;
}

function recalcularTotalesDia(dia) {
  const vendido = Number(dia.totalVendido) || 0;
  const totalGastos = dia.gastos.reduce(function (acc, g) {
    return acc + (Number(g.monto) || 0);
  }, 0);
  dia.totalGastos = totalGastos;
  dia.impactoSaldo = vendido - totalGastos;
}

// ===== Inicio: Saldo con ojo, Pedido y Gasto =====
let saldoOculto = false;
const btnToggleSaldo = document.getElementById("btn-toggle-saldo");
const saldoElem = document.getElementById("saldo-actual");

function cargarSaldoGlobal() {
  const saldo = obtenerSaldoGlobal();
  if (saldoOculto) {
    saldoElem.textContent = "••••••";
    btnToggleSaldo.textContent = "🙈";
  } else {
    saldoElem.textContent = formatoPesos(saldo);
    btnToggleSaldo.textContent = "👁️";
  }
}

btnToggleSaldo.addEventListener("click", function () {
  saldoOculto = !saldoOculto;
  cargarSaldoGlobal();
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

let itemsPedidoActual = []; // último agregado arriba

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

  // Último agregado arriba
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

  // Sumar stock al inventario actual
  const inv = obtenerInventarioGuardado();
  itemsPedidoActual.forEach(function (item) {
    inv[item.id] = (Number(inv[item.id]) || 0) + (Number(item.cantidad) || 0);
  });
  localStorage.setItem("inventario", JSON.stringify(inv));

  // Registrar en historial y descontar monto como gasto si corresponde
  const registros = obtenerRegistrosDias();
  const dia = buscarOCrearDia(registros, fechaElegida);

  const resumenItems = itemsPedidoActual.map(function (it) {
    return { id: it.id, nombre: it.nombre, cantidad: it.cantidad };
  });

  dia.pedidos.unshift({
    fecha: fechaElegida,
    monto: montoPedido,
    items: resumenItems
  });

  if (montoPedido > 0) {
    dia.gastos.unshift({
      detalle: "Pedido de mercadería",
      monto: montoPedido,
      esPedido: true
    });
  }

  dia.inventarioCierre = Object.assign({}, inv);
  recalcularTotalesDia(dia);
  guardarRegistrosDias(registros);

  const nuevoSaldo = obtenerSaldoGlobal() - montoPedido;
  guardarSaldoGlobal(nuevoSaldo);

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
    detalle: nombre,
    monto: monto,
    esPedido: false
  });
  recalcularTotalesDia(dia);
  guardarRegistrosDias(registros);

  const nuevoSaldo = obtenerSaldoGlobal() - monto;
  guardarSaldoGlobal(nuevoSaldo);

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

// ===== Pantalla Registro (sin stock previo, casillas vacías y fecha editable) =====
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

  // Descontar unidades vendidas del inventario guardado
  const inv = obtenerInventarioGuardado();
  PRODUCTOS.forEach(function (p) {
    const vendidas = Number(cantidadesVendidas[p.id]) || 0;
    const stockActual = Number(inv[p.id]) || 0;
    inv[p.id] = Math.max(0, stockActual - vendidas);
  });
  localStorage.setItem("inventario", JSON.stringify(inv));

  // Guardar / acumular en el día elegido del historial
  const registros = obtenerRegistrosDias();
  const dia = buscarOCrearDia(registros, fechaElegida);
  dia.totalVendido = (Number(dia.totalVendido) || 0) + totalVendidoHoy;
  dia.inventarioCierre = Object.assign({}, inv);
  recalcularTotalesDia(dia);
  guardarRegistrosDias(registros);

  // Sumar ventas al saldo global
  const nuevoSaldo = obtenerSaldoGlobal() + totalVendidoHoy;
  guardarSaldoGlobal(nuevoSaldo);

  // Vaciar casillas para el siguiente registro y volver a Inicio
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

// ===== Pantalla Historial: borrar días seleccionados y editar día con lápiz =====
const contenedorHistorial = document.getElementById("contenedor-historial");
const btnModoBorrarDias = document.getElementById("btn-modo-borrar-dias");
const barraBorrarSeleccion = document.getElementById("barra-borrar-seleccion");
const contadorSeleccionados = document.getElementById("contador-seleccionados");
const btnEliminarSeleccionados = document.getElementById("btn-eliminar-seleccionados");

const overlayEdicionDia = document.getElementById("overlay-edicion-dia");
const btnCerrarEdicionDia = document.getElementById("btn-cerrar-edicion-dia");
const btnCancelarEdicionDia = document.getElementById("btn-cancelar-edicion-dia");
const btnGuardarEdicionDia = document.getElementById("btn-guardar-edicion-dia");
const editDiaFecha = document.getElementById("edit-dia-fecha");
const editDiaVentas = document.getElementById("edit-dia-ventas");
const editDiaGastos = document.getElementById("edit-dia-gastos");

let modoSeleccionBorrar = false;
let idsSeleccionados = new Set();
let diaEditandoId = null;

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

function abrirModalEdicionDia(dia) {
  diaEditandoId = dia.id;
  editDiaFecha.value = dia.fecha || fechaHoyISO();
  editDiaVentas.value = Number(dia.totalVendido) || 0;
  const gastosActuales = dia.totalGastos !== undefined
    ? Number(dia.totalGastos) || 0
    : (Array.isArray(dia.gastos) ? dia.gastos.reduce(function (a, g) { return a + (Number(g.monto) || 0); }, 0) : 0);
  editDiaGastos.value = gastosActuales;
  overlayEdicionDia.style.display = "flex";
}

function cerrarModalEdicionDia() {
  overlayEdicionDia.style.display = "none";
  diaEditandoId = null;
}

btnCerrarEdicionDia.addEventListener("click", cerrarModalEdicionDia);
btnCancelarEdicionDia.addEventListener("click", cerrarModalEdicionDia);

btnGuardarEdicionDia.addEventListener("click", function () {
  if (!diaEditandoId) return;
  const registros = obtenerRegistrosDias();
  const dia = registros.find(function (r) { return r.id === diaEditandoId; });
  if (!dia) return;

  const impactoAnterior = Number(dia.impactoSaldo) || ((Number(dia.totalVendido) || 0) - (Number(dia.totalGastos) || 0));

  const nuevaFecha = editDiaFecha.value || dia.fecha;
  const nuevasVentas = Math.max(0, Math.floor(Number(editDiaVentas.value) || 0));
  const nuevosGastos = Math.max(0, Math.floor(Number(editDiaGastos.value) || 0));

  dia.fecha = nuevaFecha;
  dia.totalVendido = nuevasVentas;
  dia.totalGastos = nuevosGastos;
  dia.impactoSaldo = nuevasVentas - nuevosGastos;

  // Ajustar diferencia en saldo global
  const diferenciaSaldo = dia.impactoSaldo - impactoAnterior;
  guardarSaldoGlobal(obtenerSaldoGlobal() + diferenciaSaldo);

  guardarRegistrosDias(registros);
  cargarSaldoGlobal();
  cerrarModalEdicionDia();
  renderizarHistorial();
});

function renderizarHistorial() {
  const registros = obtenerRegistrosDias().slice().sort(function (a, b) {
    return String(b.fecha).localeCompare(String(a.fecha));
  });

  if (!registros.length) {
    barraBorrarSeleccion.style.display = "none";
    contenedorHistorial.innerHTML = '<p class="aviso">Aún no hay días registrados.</p>';
    return;
  }

  const htmlDias = registros.map(function (reg) {
    const idReg = reg.id || reg.fecha;
    const vendido = Number(reg.totalVendido) || 0;
    const gastos = Array.isArray(reg.gastos) ? reg.gastos : [];
    const pedidos = Array.isArray(reg.pedidos) ? reg.pedidos : [];
    const totalGastos = reg.totalGastos !== undefined
      ? Number(reg.totalGastos) || 0
      : gastos.reduce(function (acc, g) { return acc + (Number(g.monto) || 0); }, 0);
    const cambio = reg.impactoSaldo !== undefined ? Number(reg.impactoSaldo) || 0 : (vendido - totalGastos);
    const signo = cambio > 0 ? "+" : "";

    const pedidosHtml = pedidos.length
      ? '<ul class="lista-detalle">' + pedidos.map(function (ped) {
          const detalleCigarros = (ped.items || []).map(function (it) {
            return escaparTexto(it.nombre) + " (" + it.cantidad + ")";
          }).join(", ");
          return "<li><span><strong>Pedido</strong> · " + (detalleCigarros || "Cigarros") + "</span><strong>" + formatoPesos(Number(ped.monto) || 0) + "</strong></li>";
        }).join("") + "</ul>"
      : "";

    const gastosHtml = gastos.length
      ? '<ul class="lista-detalle">' + gastos.map(function (g) {
          return "<li><span>" + escaparTexto(g.detalle || "Gasto") + "</span><strong>" + formatoPesos(Number(g.monto) || 0) + "</strong></li>";
        }).join("") + "</ul>"
      : '<p class="ayuda-texto">Sin gastos registrados ese día.</p>';

    const checkedAttr = idsSeleccionados.has(idReg) ? "checked" : "";
    const checkboxHtml = modoSeleccionBorrar
      ? '<input type="checkbox" class="check-borrar-dia" data-id="' + escaparTexto(idReg) + '" ' + checkedAttr + ">"
      : "";

    return '<article class="tarjeta-dia" data-id="' + escaparTexto(idReg) + '">' +
      '<div class="cabecera-dia-wrap">' +
        checkboxHtml +
        '<button type="button" class="cabecera-dia">' +
          "<div>" +
            '<span class="dia-fecha">' + escaparTexto(formatearFechaLarga(reg.fecha)) + "</span>" +
            '<span class="dia-resumen">Ventas: ' + formatoPesos(vendido) + " · Gastos: " + formatoPesos(totalGastos) + "</span>" +
          "</div>" +
          '<span class="dia-cambio">' + signo + formatoPesos(cambio) + "</span>" +
        "</button>" +
      "</div>" +
      '<div class="detalle-dia">' +
        (pedidos.length ? "<h3>Pedidos ingresados</h3>" + pedidosHtml : "") +
        "<h3>Gastos del día</h3>" +
        gastosHtml +
        '<div class="pie-detalle-lapiz">' +
          '<button type="button" class="btn-lapiz-dia" data-id="' + escaparTexto(idReg) + '">✏️ Editar día</button>' +
        "</div>" +
      "</div>" +
      "</article>";
  }).join("");

  contenedorHistorial.innerHTML = '<div class="lista-historial">' + htmlDias + "</div>";

  contenedorHistorial.querySelectorAll(".cabecera-dia").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (modoSeleccionBorrar) return;
      const tarjeta = btn.closest(".tarjeta-dia");
      if (tarjeta) {
        tarjeta.classList.toggle("abierto");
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

  contenedorHistorial.querySelectorAll(".btn-lapiz-dia").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const id = btn.dataset.id;
      const dia = obtenerRegistrosDias().find(function (r) { return (r.id || r.fecha) === id; });
      if (dia) {
        abrirModalEdicionDia(dia);
      }
    });
  });
}

// ===== Arranque =====
cargarSaldoGlobal();
mostrarInventario();
irAPantalla(1);