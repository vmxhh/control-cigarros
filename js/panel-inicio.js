// ============================================================
// Panel de Inicio: saludo, asistente de mensajes y gráfico de ventas
// Lo carga app.js automáticamente al final.
// ============================================================

const NOMBRE_USUARIA = "Yasna";

const NOMBRES_DIA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const NOMBRES_DIA_CORTO = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const ORDEN_SEMANA = [1, 2, 3, 4, 5, 6, 0]; // lunes a domingo

const DIAS_AVISO_PEDIDO = 14; // días sin pedido para recordar uno
const STOCK_BAJO = 3;         // desde cuántas unidades se considera stock bajo

const GRAFICO = { ancho: 320, alto: 170, margenX: 14, margenArriba: 22, margenAbajo: 26 };

let rangoGrafico = 30; // 7, 30 o 0 (todo)
let indiceMensaje = 0;
let mensajesActuales = [];
let puntosGrafico = [];
let firmaPanel = "";

function renderSaludo() {
  const saludoElem = document.getElementById("saludo-tiempo");
  const nombreElem = document.getElementById("nombre-yasna");
  if (!saludoElem && !nombreElem) return;

  const hora = new Date().getHours();
  let saludo = "Buenas noches";
  if (hora < 12) {
    saludo = "Buenos días";
  } else if (hora < 20) {
    saludo = "Buenas tardes";
  }

  if (saludoElem) {
    saludoElem.textContent = saludo;
  }
  if (nombreElem) {
    nombreElem.textContent = NOMBRE_USUARIA;
  }
}

// ===== Utilidades de fechas y números =====
function fechaDesdeISO(iso) {
  const p = String(iso || "").split("-");
  if (p.length !== 3) return null;
  const f = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return isNaN(f.getTime()) ? null : f;
}

function diasEntre(isoDesde, isoHasta) {
  const a = fechaDesdeISO(isoDesde);
  const b = fechaDesdeISO(isoHasta);
  if (!a || !b) return 0;
  return Math.round((b - a) / 86400000);
}

function sumarDiasISO(iso, n) {
  const f = fechaDesdeISO(iso);
  f.setDate(f.getDate() + n);
  return f.getFullYear() + "-" +
    String(f.getMonth() + 1).padStart(2, "0") + "-" +
    String(f.getDate()).padStart(2, "0");
}

function formatoDiaMes(iso) {
  const f = fechaDesdeISO(iso);
  if (!f) return iso;
  return String(f.getDate()).padStart(2, "0") + "/" + String(f.getMonth() + 1).padStart(2, "0");
}

function formatoFechaCorta(iso) {
  const f = fechaDesdeISO(iso);
  if (!f) return iso;
  return NOMBRES_DIA_CORTO[f.getDay()] + " " + formatoDiaMes(iso);
}

function redondear1(n) {
  return Math.round(n * 10) / 10;
}

function compacto(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(".", ",") + "M";
  if (n >= 1000) return Math.round(n / 1000) + "k";
  return String(Math.round(n));
}

function abreviarPesos(n) {
  if (n >= 1000000) return "$" + (n / 1000000).toFixed(1).replace(".", ",") + " M";
  if (n >= 1000) return "$" + Math.round(n / 1000) + " mil";
  return "$" + Math.round(n);
}

function pluralDia(nombre) {
  const m = nombre.toLowerCase();
  return m.endsWith("s") ? m : m + "s";
}

function techoAgradable(valor) {
  if (valor <= 0) return 1000;
  const exponente = Math.pow(10, Math.floor(Math.log10(valor)));
  const fraccion = valor / exponente;
  const pasos = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  for (let i = 0; i < pasos.length; i++) {
    if (fraccion <= pasos[i] + 1e-9) return pasos[i] * exponente;
  }
  return 10 * exponente;
}

// ===== Datos de ventas (SOLO ventas, no gastos) =====
// Solo cuenta días con ventas mayores a 0, así un día con solo un pedido no baja el gráfico.
function obtenerVentasDiarias() {
  const mapa = {};
  obtenerRegistrosDias().forEach(function (r) {
    const v = Number(r.totalVendido) || 0;
    if (v <= 0 || !r.fecha) return;
    mapa[r.fecha] = (mapa[r.fecha] || 0) + v;
  });
  return Object.keys(mapa).sort().map(function (f) {
    return { fecha: f, total: mapa[f] };
  });
}

function ventasDelPeriodo(todas) {
  if (rangoGrafico === 0) return todas;
  const hoy = fechaHoyISO();
  return todas.filter(function (v) {
    return diasEntre(v.fecha, hoy) < rangoGrafico;
  });
}

function promediosPorDiaSemana(todas) {
  const suma = [0, 0, 0, 0, 0, 0, 0];
  const cant = [0, 0, 0, 0, 0, 0, 0];
  todas.forEach(function (v) {
    const f = fechaDesdeISO(v.fecha);
    if (!f) return;
    suma[f.getDay()] += v.total;
    cant[f.getDay()] += 1;
  });
  return suma.map(function (s, i) {
    return { dia: i, promedio: cant[i] ? s / cant[i] : 0, cantidad: cant[i] };
  });
}

// ===== Gráfico de evolución =====
function seleccionarPunto(i) {
  const p = puntosGrafico[i];
  if (!p) return;
  const guia = document.getElementById("g-guia");
  const marcador = document.getElementById("g-marcador");
  const detalle = document.getElementById("grafico-detalle");
  if (guia) {
    guia.setAttribute("x1", p.x);
    guia.setAttribute("x2", p.x);
  }
  if (marcador) {
    marcador.setAttribute("cx", p.x);
    marcador.setAttribute("cy", p.y);
  }
  if (detalle) {
    detalle.innerHTML = "<span>" + formatoFechaCorta(p.fecha) + "</span><strong>" + formatoPesos(p.total) + "</strong>";
  }
}

function renderGrafico() {
  const cont = document.getElementById("grafico-contenido");
  if (!cont) return;

  const todas = obtenerVentasDiarias();
  const datos = ventasDelPeriodo(todas);

  document.querySelectorAll("#panel-grafico .btn-rango").forEach(function (b) {
    b.classList.toggle("activo", Number(b.dataset.rango) === rangoGrafico);
  });

  if (!datos.length) {
    puntosGrafico = [];
    cont.innerHTML = '<p class="grafico-vacio">' + (todas.length
      ? "No hay ventas en este período. Prueba con &quot;Todo&quot;."
      : "Aún no hay ventas registradas. Cuando guardes tu primer día en Registro, aquí verás cómo evolucionan tus ventas.") + "</p>";
    return;
  }

  const G = GRAFICO;
  const anchoUtil = G.ancho - G.margenX * 2;
  const altoUtil = G.alto - G.margenArriba - G.margenAbajo;
  const yBase = G.margenArriba + altoUtil;
  const maximo = Math.max.apply(null, datos.map(function (d) { return d.total; }));
  const techo = techoAgradable(maximo * 1.08);
  const n = datos.length;

  puntosGrafico = datos.map(function (d, i) {
    return {
      fecha: d.fecha,
      total: d.total,
      x: redondear1(n === 1 ? G.ancho / 2 : G.margenX + anchoUtil * i / (n - 1)),
      y: redondear1(G.margenArriba + altoUtil * (1 - d.total / techo))
    };
  });
  const primero = puntosGrafico[0];
  const ultimo = puntosGrafico[n - 1];

  // Curva suave entre puntos
  let trazo = "M" + primero.x + "," + primero.y;
  for (let i = 1; i < n; i++) {
    const a = puntosGrafico[i - 1];
    const b = puntosGrafico[i];
    const cx = redondear1((a.x + b.x) / 2);
    trazo += " C" + cx + "," + a.y + " " + cx + "," + b.y + " " + b.x + "," + b.y;
  }
  const areaTrazo = trazo + " L" + ultimo.x + "," + yBase + " L" + primero.x + "," + yBase + " Z";

  const defs =
    "<defs>" +
      '<linearGradient id="gv-linea" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="0%" style="stop-color:var(--pi-medio,#8b5cf6)"/>' +
        '<stop offset="100%" style="stop-color:var(--pi-oscuro,#5b21b6)"/>' +
      "</linearGradient>" +
      '<linearGradient id="gv-area" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" style="stop-color:var(--pi-medio,#8b5cf6);stop-opacity:0.45"/>' +
        '<stop offset="100%" style="stop-color:var(--pi-medio,#8b5cf6);stop-opacity:0"/>' +
      "</linearGradient>" +
    "</defs>";

  let rejilla = "";
  [0, 0.5, 1].forEach(function (f) {
    const y = redondear1(G.margenArriba + altoUtil * (1 - f));
    rejilla += '<line class="g-rejilla" x1="' + G.margenX + '" y1="' + y + '" x2="' + (G.ancho - G.margenX) + '" y2="' + y + '"/>';
    if (f > 0) {
      rejilla += '<text class="g-eje" x="' + G.margenX + '" y="' + (y - 4) + '">' + abreviarPesos(techo * f) + "</text>";
    }
  });

  const areaSvg = n > 1 ? '<path d="' + areaTrazo + '" fill="url(#gv-area)"/>' : "";
  const lineaSvg = n > 1 ? '<path class="g-linea" d="' + trazo + '" stroke="url(#gv-linea)"/>' : "";

  let puntosSvg = "";
  if (n <= 31) {
    puntosSvg = puntosGrafico.map(function (p) {
      return '<circle class="g-punto" cx="' + p.x + '" cy="' + p.y + '" r="2.6"/>';
    }).join("");
  }

  const guia = '<line id="g-guia" class="g-guia" x1="' + ultimo.x + '" y1="' + G.margenArriba + '" x2="' + ultimo.x + '" y2="' + yBase + '"/>';
  const marcador = '<circle id="g-marcador" class="g-marcador" cx="' + ultimo.x + '" cy="' + ultimo.y + '" r="5.5"/>';

  let indicesEtiqueta = [];
  if (n <= 7) {
    for (let i = 0; i < n; i++) indicesEtiqueta.push(i);
  } else {
    indicesEtiqueta = [0, Math.round((n - 1) / 2), n - 1];
  }
  const etiquetasX = indicesEtiqueta.map(function (i) {
    const p = puntosGrafico[i];
    let ancla = "middle";
    if (n > 1 && i === 0) ancla = "start";
    else if (n > 1 && i === n - 1) ancla = "end";
    return '<text class="g-eje" text-anchor="' + ancla + '" x="' + p.x + '" y="' + (G.alto - 8) + '">' + formatoDiaMes(p.fecha) + "</text>";
  }).join("");

  // Resumen del período
  const total = datos.reduce(function (acc, d) { return acc + d.total; }, 0);
  const promedio = Math.round(total / n);
  const mejor = datos.reduce(function (m, d) { return d.total > m.total ? d : m; }, datos[0]);

  function chip(etiqueta, valor) {
    return '<div class="chip-grafico"><span>' + etiqueta + "</span><strong>" + valor + "</strong></div>";
  }
  const chips = '<div class="chips-grafico">' +
    chip("Total", abreviarPesos(total)) +
    chip("Promedio por día", abreviarPesos(promedio)) +
    chip("Mejor día", formatoDiaMes(mejor.fecha) + " · " + abreviarPesos(mejor.total)) +
    "</div>";

  // Qué día de la semana se vende más (usa todo el historial)
  const prom = promediosPorDiaSemana(todas);
  const mayor = prom.reduce(function (m, p) { return p.promedio > m.promedio ? p : m; }, prom[0]);
  let semanaHtml = "";
  if (todas.length >= 2 && mayor.promedio > 0) {
    const barras = ORDEN_SEMANA.map(function (dia) {
      const p = prom[dia];
      const alto = p.promedio > 0 ? Math.max(5, Math.round(p.promedio / mayor.promedio * 54)) : 3;
      return '<div class="barra-semana' + (dia === mayor.dia ? " mejor" : "") + '">' +
        '<span class="valor">' + (p.promedio > 0 ? compacto(p.promedio) : "–") + "</span>" +
        '<div class="columna" style="height:' + alto + 'px"></div>' +
        '<span class="dia">' + NOMBRES_DIA_CORTO[dia] + "</span>" +
        "</div>";
    }).join("");
    semanaHtml =
      '<div class="semana-bloque">' +
        '<div class="semana-titulo">¿Qué día se vende más?</div>' +
        '<div class="barras-semana">' + barras + "</div>" +
        '<p class="semana-nota">Los <b>' + pluralDia(NOMBRES_DIA[mayor.dia]) + "</b> son tu día más fuerte: " +
        formatoPesos(Math.round(mayor.promedio)) + " en promedio. Según " + todas.length + " días registrados" +
        (todas.length < 7 ? " (aún son pocos datos, mientras más días anotes, más confiable)." : ".") + "</p>" +
      "</div>";
  } else {
    semanaHtml = '<p class="semana-nota">Cuando tengas más días registrados, aquí verás qué día de la semana se vende más.</p>';
  }

  cont.innerHTML =
    '<div class="grafico-detalle" id="grafico-detalle"></div>' +
    '<svg id="svg-grafico" class="svg-grafico" viewBox="0 0 ' + G.ancho + " " + G.alto + '" role="img" aria-label="Evolución de las ventas diarias">' +
      defs + rejilla + areaSvg + lineaSvg + puntosSvg + guia + marcador + etiquetasX +
    "</svg>" +
    chips +
    semanaHtml;

  const svg = document.getElementById("svg-grafico");
  svg.addEventListener("click", function (e) {
    const caja = svg.getBoundingClientRect();
    const x = (e.clientX - caja.left) / caja.width * G.ancho;
    let indice = 0;
    let distancia = Infinity;
    puntosGrafico.forEach(function (p, i) {
      const d = Math.abs(p.x - x);
      if (d < distancia) {
        distancia = d;
        indice = i;
      }
    });
    seleccionarPunto(indice);
  });

  seleccionarPunto(n - 1);
}

// ===== Asistente de mensajes (funciona con reglas, sin internet) =====
const MENSAJES_ANIMO = [
  { icono: "💜", titulo: "Para ti", texto: "Cada cajetilla cuenta. Tu negocio avanza día a día, ¡y se nota!" },
  { icono: "🌟", titulo: "Buen trabajo", texto: "Llevar las cuentas al día es la mitad del éxito. ¡Vas muy bien!" },
  { icono: "☕", titulo: "Buen día", texto: "Un cafecito, una sonrisa y a vender. ¡Que sea un gran día!" },
  { icono: "🚀", titulo: "Ánimo", texto: "Los números ordenados de hoy son las buenas decisiones de mañana." },
  { icono: "🌸", titulo: "Un respiro", texto: "Acuérdate de descansar un ratito en el día. Trabajas mucho y lo mereces." },
  { icono: "💪", titulo: "Constancia", texto: "Cada día registrado es un paso más hacia un negocio más ordenado." },
  { icono: "✨", titulo: "Para hoy", texto: "Hoy es un buen día para vender y para sonreír." },
  { icono: "🍀", titulo: "Clientes", texto: "Los clientes de siempre son un tesoro. Un saludo amable hace la diferencia." },
  { icono: "🧮", titulo: "Dato útil", texto: "Anotar todo a diario evita que los números se escapen. ¡Sigue así!" },
  { icono: "🌈", titulo: "Ánimo", texto: "Después de un día lento viene uno mejor. ¡Arriba!" },
  { icono: "🎯", titulo: "Meta del día", texto: "Dejar todo anotado antes de cerrar. ¡Tú puedes!" }
];

function construirMensajes() {
  const lista = [];
  function agregar(orden, tipo, icono, titulo, texto) {
    lista.push({ orden: orden, tipo: tipo, icono: icono, titulo: titulo, texto: texto });
  }

  const hoy = fechaHoyISO();
  const ahora = new Date();
  const hora = ahora.getHours();
  const diaHoy = ahora.getDay();
  const todas = obtenerVentasDiarias();
  const registros = obtenerRegistrosDias();
  const inv = obtenerInventarioGuardado();
  const saldo = obtenerSaldoGlobal();

  const mapaVentas = {};
  todas.forEach(function (v) { mapaVentas[v.fecha] = v.total; });

// --- Avisos programados (miércoles, jueves y viernes) + stock y pedidos ---
  const ajustesApp = typeof obtenerAjustesApp === "function"
    ? obtenerAjustesApp()
    : { umbralStockBajo: STOCK_BAJO, recordarJueves: true, recordarViernes: true };
  const umbralStock = ajustesApp.umbralStockBajo !== undefined
    ? Number(ajustesApp.umbralStockBajo)
    : STOCK_BAJO;

  const hayStock = Object.keys(inv).some(function (id) { return Number(inv[id]) > 0; });
  const vendidosRecientes = new Set();
  registros.forEach(function (r) {
    if (diasEntre(r.fecha, hoy) <= 14) {
      (r.ventas || []).forEach(function (v) {
        (v.items || []).forEach(function (it) { vendidosRecientes.add(it.id); });
      });
    }
  });

  const bajos = hayStock
    ? PRODUCTOS.filter(function (p) {
        const s = Number(inv[p.id]) || 0;
        return s <= umbralStock && (s > 0 || vendidosRecientes.has(p.id));
      })
    : [];

  // Conteo de ventas por producto: últimos 7 días vs 7 días anteriores
  const ventasUltimos7 = {};
  const ventasAnteriores7 = {};
  registros.forEach(function (r) {
    const d = diasEntre(r.fecha, hoy);
    if (d >= 0 && d <= 6) {
      (r.ventas || []).forEach(function (v) {
        (v.items || []).forEach(function (it) {
          ventasUltimos7[it.nombre] = (ventasUltimos7[it.nombre] || 0) + (Number(it.cantidad) || 0);
        });
      });
    } else if (d >= 7 && d <= 13) {
      (r.ventas || []).forEach(function (v) {
        (v.items || []).forEach(function (it) {
          ventasAnteriores7[it.nombre] = (ventasAnteriores7[it.nombre] || 0) + (Number(it.cantidad) || 0);
        });
      });
    }
  });

  const nombresAnalizados = new Set(Object.keys(ventasUltimos7).concat(Object.keys(ventasAnteriores7)));
  const subieronProd = [];
  const bajaronProd = [];
  nombresAnalizados.forEach(function (nombre) {
    const act = ventasUltimos7[nombre] || 0;
    const ant = ventasAnteriores7[nombre] || 0;
    if (act > ant && act > 0) subieronProd.push({ nombre: nombre, act: act, ant: ant });
    if (act < ant) bajaronProd.push({ nombre: nombre, act: act, ant: ant });
  });
  subieronProd.sort(function (a, b) { return (b.act - b.ant) - (a.act - a.ant); });
  bajaronProd.sort(function (a, b) { return (b.ant - b.act) - (a.ant - a.act); });

  const pedidoRegistradoHoy = registros.some(function (r) {
    return (r.pedidos || []).some(function (p) { return (p.fecha || r.fecha) === hoy; });
  });

  // Miércoles (diaHoy === 3)
  if (diaHoy === 3 && ajustesApp.recordarJueves !== false) {
    agregar(1, "aviso", "🗓️", "Recordatorio para mañana",
      "Hola Yasna, mañana jueves toca hacer pedido. Aprovecha de revisar qué cajetillas están faltando.");
  }

  // Jueves (diaHoy === 4)
  if (diaHoy === 4 && ajustesApp.recordarJueves !== false) {
    let textoJueves = pedidoRegistradoHoy
      ? "Ya registraste un pedido hoy, ¡excelente! "
      : "¿Ya hiciste el pedido de hoy? ";

    const detallesJueves = [];
    if (bajos.length) {
      const listaBajos = bajos.slice(0, 4).map(function (p) {
        const s = Number(inv[p.id]) || 0;
        return p.nombre + (s === 0 ? " (agotado)" : " (" + s + ")");
      }).join(", ");
      detallesJueves.push("tienes stock bajo en " + listaBajos);
    }
    if (subieronProd.length) {
      const listaSub = subieronProd.slice(0, 2).map(function (x) {
        return x.nombre + " (" + x.act + " un.)";
      }).join(" y ");
      detallesJueves.push("subieron las ventas de " + listaSub);
    }
    if (bajaronProd.length) {
      const listaBaj = bajaronProd.slice(0, 2).map(function (x) {
        return x.nombre + " (" + x.act + " un.)";
      }).join(" y ");
      detallesJueves.push("bajaron un poco " + listaBaj);
    }

    if (detallesJueves.length) {
      textoJueves += "Para ayudarte a pedir: " + detallesJueves.join("; ") + ".";
    } else {
      textoJueves += "Revisa tu stock antes de enviar el pedido para que no falte nada.";
    }

    agregar(1, "aviso", "🛒", "Día de pedido (jueves)", textoJueves);
  }

  // Viernes (diaHoy === 5)
  if (diaHoy === 5 && ajustesApp.recordarViernes !== false) {
    const textoViernes = pedidoRegistradoHoy
      ? "¡Qué bien! Ya ingresaste el pedido de hoy y tu stock quedó actualizado."
      : "¿Lista para ingresar el pedido de hoy? Cuando llegue, anótalo en Nuevo pedido para sumar el stock.";
    agregar(1, "aviso", "📦", "Llegada de pedido (viernes)", textoViernes);
  }

  if (hayStock) {
    if (bajos.length) {
      const partes = bajos.slice(0, 5).map(function (p) {
        const s = Number(inv[p.id]) || 0;
        return p.nombre + (s === 0 ? " (agotado)" : " (" + s + ")");
      });
      agregar(1, "aviso", "📦", "Stock bajo",
        "Quedan pocas unidades de: " + partes.join(", ") + (bajos.length > 5 ? " y " + (bajos.length - 5) + " más" : "") + ".");
    }
  } else if (todas.length > 0) {
    agregar(1, "aviso", "📦", "Falta cargar el stock",
      "Todavía no hay stock cargado en la app, por eso el inventario aparece en 0. Puedes cargarlo registrando un pedido con las cajetillas que tienes.");
  }

  let ultimoPedido = null;
  registros.forEach(function (r) {
    (r.pedidos || []).forEach(function (p) {
      const f = p.fecha || r.fecha;
      if (f && (!ultimoPedido || f > ultimoPedido)) ultimoPedido = f;
    });
  });
  if (ultimoPedido) {
    const dias = diasEntre(ultimoPedido, hoy);
    if (dias >= DIAS_AVISO_PEDIDO) {
      agregar(1, "aviso", "🛒", "Hora de pensar en un pedido",
        "Hace " + dias + " días que no registras un pedido. Revisa el stock y anota lo que necesites.");
    }
  } else if (todas.length > 0) {
    agregar(1, "aviso", "🛒", "Pedidos",
      "Aún no hay pedidos registrados en la app. Cuando llegue mercadería, anótala como pedido para que el stock quede al día.");
  }

  if (ahora.getMonth() === 11) {
    agregar(1, "aviso", "🎄", "Se vienen las fiestas",
      "En diciembre suele haber más movimiento. Es un buen momento para revisar el stock con tiempo.");
  }

  // --- Información ---
  const sumaRango = function (desde, hasta) {
    return todas.filter(function (v) {
      const d = diasEntre(v.fecha, hoy);
      return d >= desde && d <= hasta;
    });
  };
  const semanaActual = sumaRango(0, 6);
  const semanaAnterior = sumaRango(7, 13);
  const totalActual = semanaActual.reduce(function (a, v) { return a + v.total; }, 0);
  const totalAnterior = semanaAnterior.reduce(function (a, v) { return a + v.total; }, 0);
  if (totalActual > 0) {
    let texto = "En los últimos 7 días vendiste " + formatoPesos(totalActual) + ".";
    if (totalAnterior > 0) {
      const pct = Math.round(Math.abs(totalActual - totalAnterior) / totalAnterior * 100);
      if (pct === 0) {
        texto += " Es casi igual que los 7 días anteriores.";
      } else {
        texto += " Eso es un " + pct + "% " + (totalActual > totalAnterior ? "más" : "menos") + " que los 7 días anteriores.";
      }
    }
    const mejorSemana = semanaActual.reduce(function (m, v) { return v.total > m.total ? v : m; }, semanaActual[0]);
    texto += " Tu mejor día fue " + formatoFechaCorta(mejorSemana.fecha) + ".";
    agregar(2, "info", "📊", "Resumen de la semana", texto);
  }

  if (mapaVentas[hoy]) {
    const mismosDias = todas.filter(function (v) {
      const f = fechaDesdeISO(v.fecha);
      return v.fecha !== hoy && f && f.getDay() === diaHoy;
    });
    if (mismosDias.length >= 3) {
      const prom = mismosDias.reduce(function (a, v) { return a + v.total; }, 0) / mismosDias.length;
      const razon = mapaVentas[hoy] / prom;
      if (razon >= 1.3) {
        agregar(2, "info", "🎉", "¡Buen día de ventas!",
          "Hoy vendiste más de lo normal para un " + NOMBRES_DIA[diaHoy].toLowerCase() + " (promedio " + formatoPesos(Math.round(prom)) + ").");
      } else if (razon <= 0.6) {
        agregar(2, "info", "🌤️", "Un día más tranquilo",
          "Hoy las ventas están bajo lo habitual para un " + NOMBRES_DIA[diaHoy].toLowerCase() + " (promedio " + formatoPesos(Math.round(prom)) + "). Pasa en los mejores negocios.");
      }
    }
  }

  const promSemana = promediosPorDiaSemana(todas)[diaHoy];
  if (promSemana.cantidad >= 2) {
    agregar(2, "info", "📅", "Hoy es " + NOMBRES_DIA[diaHoy].toLowerCase(),
      "Los " + pluralDia(NOMBRES_DIA[diaHoy]) + " vendes en promedio " + formatoPesos(Math.round(promSemana.promedio)) + ".");
  }

  let cursor = mapaVentas[hoy] ? hoy : sumarDiasISO(hoy, -1);
  let racha = 0;
  while (mapaVentas[cursor]) {
    racha++;
    cursor = sumarDiasISO(cursor, -1);
  }
  if (racha >= 3) {
    agregar(2, "info", "🔥", "Racha de " + racha + " días",
      "Llevas " + racha + " días seguidos con ventas anotadas. ¡Excelente constancia!");
  }

  if (todas.length >= 5) {
    const record = todas.reduce(function (m, v) { return v.total > m.total ? v : m; }, todas[0]);
    if (record.fecha === hoy) {
      agregar(2, "info", "🏆", "¡Récord!", "Hoy es tu mejor día registrado: " + formatoPesos(record.total) + ". ¡Felicitaciones!");
    } else {
      agregar(2, "info", "🏆", "Tu mejor día",
        "Tu mejor día registrado fue " + formatoFechaCorta(record.fecha) + " con " + formatoPesos(record.total) + ".");
    }
  }

  // --- Ánimo (siempre hay al menos uno) ---
  const diaDelAnio = Math.floor((ahora - new Date(ahora.getFullYear(), 0, 0)) / 86400000);
  const a1 = MENSAJES_ANIMO[diaDelAnio % MENSAJES_ANIMO.length];
  const a2 = MENSAJES_ANIMO[(diaDelAnio + 5) % MENSAJES_ANIMO.length];
  agregar(3, "animo", a1.icono, a1.titulo, a1.texto);
  if (a2 !== a1) agregar(3, "animo", a2.icono, a2.titulo, a2.texto);

  lista.sort(function (a, b) { return a.orden - b.orden; });
  return lista;
}

function renderMensaje() {
  const cont = document.getElementById("panel-ia");
  if (!cont || !mensajesActuales.length) return;
  if (indiceMensaje >= mensajesActuales.length) indiceMensaje = 0;
  const m = mensajesActuales[indiceMensaje];
  cont.className = "panel-ia tipo-" + m.tipo;
  cont.innerHTML =
    '<div class="ia-icono">' + m.icono + "</div>" +
    '<div class="ia-cuerpo">' +
      '<div class="ia-titulo">' + escaparTexto(m.titulo) + "</div>" +
      '<div class="ia-texto">' + escaparTexto(m.texto) + "</div>" +
      '<div class="ia-pie">Toca para ver otro mensaje · ' + (indiceMensaje + 1) + "/" + mensajesActuales.length + "</div>" +
    "</div>";
}

// ===== Inserta los bloques arriba del apartado de Stock =====
function asegurarBloquesInicio() {
  if (document.getElementById("bloques-inicio")) return true;

  const botonStock = document.getElementById("btn-toggle-stock");
  const saldo = document.getElementById("saldo-actual");
  if (!botonStock || !saldo) return false;

  // Sube desde el botón de Stock hasta el bloque que está al mismo nivel que el saldo
  let ancla = botonStock;
  while (ancla.parentElement && !ancla.parentElement.contains(saldo)) {
    ancla = ancla.parentElement;
  }
  if (!ancla.parentElement) return false;

  const bloques = document.createElement("div");
  bloques.id = "bloques-inicio";
  bloques.innerHTML =
    '<section class="panel-ia tipo-animo" id="panel-ia" role="button" tabindex="0" aria-label="Mensaje para ti"></section>' +
    '<section class="panel-grafico" id="panel-grafico">' +
      '<div class="grafico-cabecera">' +
        "<div>" +
          '<div class="grafico-titulo">Evolución de ventas ✨</div>' +
          '<div class="grafico-sub">Solo ventas diarias</div>' +
        "</div>" +
        '<div class="rangos">' +
          '<button type="button" class="btn-rango" data-rango="7">7 días</button>' +
          '<button type="button" class="btn-rango" data-rango="30">30 días</button>' +
          '<button type="button" class="btn-rango" data-rango="0">Todo</button>' +
        "</div>" +
      "</div>" +
      '<div id="grafico-contenido"></div>' +
    "</section>";
  ancla.parentElement.insertBefore(bloques, ancla);

  document.getElementById("panel-ia").addEventListener("click", function () {
    indiceMensaje = (indiceMensaje + 1) % Math.max(1, mensajesActuales.length);
    renderMensaje();
  });

  document.querySelectorAll("#panel-grafico .btn-rango").forEach(function (b) {
    b.addEventListener("click", function () {
      rangoGrafico = Number(b.dataset.rango);
      renderGrafico();
    });
  });

  return true;
}

// ===== Se llama desde app.js cada vez que cambia algo en Inicio =====
function actualizarPanelInicio() {
  renderSaludo();
  if (!asegurarBloquesInicio()) return;
  const mensajes = construirMensajes();
  const firma = JSON.stringify([mensajes, obtenerVentasDiarias(), rangoGrafico, fechaHoyISO()]);
  if (firma === firmaPanel) return;
  firmaPanel = firma;
  mensajesActuales = mensajes;
  renderMensaje();
  renderGrafico();
}