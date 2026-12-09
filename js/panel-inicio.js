// ============================================================
// Panel de Inicio: saludo, panel unificado de mensajes y gráfico
// ============================================================

const NOMBRE_USUARIA = "Yasna";
const NOMBRES_DIA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const NOMBRES_DIA_CORTO = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const ORDEN_SEMANA = [1, 2, 3, 4, 5, 6, 0];

const DIAS_AVISO_PEDIDO = 14;
const STOCK_BAJO = 3;
const GRAFICO = { ancho: 320, alto: 170, margenX: 14, margenArriba: 22, margenAbajo: 26 };

let rangoGrafico = 30;
let indiceMensaje = 0;
let mensajesActuales = [];
let puntosGrafico = [];
let firmaPanel = "";

function renderSaludo() {
  const saludoElem = document.getElementById("saludo-tiempo");
  const nombreElem = document.getElementById("nombre-yasna");
  const hora = new Date().getHours();
  const saludo = hora < 12 ? "Buenos días" : (hora < 20 ? "Buenas tardes" : "Buenas noches");

  if (saludoElem) saludoElem.textContent = saludo;
  if (nombreElem) nombreElem.textContent = NOMBRE_USUARIA;
}

function fechaDesdeISO(iso) {
  const p = String(iso || "").split("-");
  if (p.length !== 3) return null;
  const f = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return isNaN(f.getTime()) ? null : f;
}

function diasEntre(isoDesde, isoHasta) {
  const a = fechaDesdeISO(isoDesde);
  const b = fechaDesdeISO(isoHasta);
  return (!a || !b) ? 0 : Math.round((b - a) / 86400000);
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
  return !f ? iso : String(f.getDate()).padStart(2, "0") + "/" + String(f.getMonth() + 1).padStart(2, "0");
}

function formatoFechaCorta(iso) {
  const f = fechaDesdeISO(iso);
  return !f ? iso : NOMBRES_DIA_CORTO[f.getDay()] + " " + formatoDiaMes(iso);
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
  const exp = Math.pow(10, Math.floor(Math.log10(valor)));
  const frac = valor / exp;
  const pasos = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  for (let i = 0; i < pasos.length; i++) {
    if (frac <= pasos[i] + 1e-9) return pasos[i] * exp;
  }
  return 10 * exp;
}

function obtenerVentasDiarias() {
  const mapa = {};
  obtenerRegistrosDias().forEach(function (r) {
    const v = Number(r.totalVendido) || 0;
    if (v > 0 && r.fecha) mapa[r.fecha] = (mapa[r.fecha] || 0) + v;
  });
  return Object.keys(mapa).sort().map(function (f) {
    return { fecha: f, total: mapa[f] };
  });
}

function ventasDelPeriodo(todas) {
  if (rangoGrafico === 0) return todas;
  const hoy = fechaHoyISO();
  return todas.filter(function (v) { return diasEntre(v.fecha, hoy) < rangoGrafico; });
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
      ? 'No hay ventas en este período. Prueba con "Todo".'
      : 'Aún no hay ventas registradas. Cuando guardes tu primer día en Registro, aquí verás cómo evolucionan tus ventas.') + '</p>';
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
  const puntosSvg = n <= 31
    ? puntosGrafico.map(function (p) { return '<circle class="g-punto" cx="' + p.x + '" cy="' + p.y + '" r="2.6"/>'; }).join("")
    : "";
  const guia = '<line id="g-guia" class="g-guia" x1="' + ultimo.x + '" y1="' + G.margenArriba + '" x2="' + ultimo.x + '" y2="' + yBase + '"/>';
  const marcador = '<circle id="g-marcador" class="g-marcador" cx="' + ultimo.x + '" cy="' + ultimo.y + '" r="5.5"/>';

  const indicesEtiqueta = n <= 7
    ? puntosGrafico.map(function (_, i) { return i; })
    : [0, Math.round((n - 1) / 2), n - 1];

  const etiquetasX = indicesEtiqueta.map(function (i) {
    const p = puntosGrafico[i];
    const ancla = n > 1 && i === 0 ? "start" : (n > 1 && i === n - 1 ? "end" : "middle");
    return '<text class="g-eje" text-anchor="' + ancla + '" x="' + p.x + '" y="' + (G.alto - 8) + '">' + formatoDiaMes(p.fecha) + "</text>";
  }).join("");

  const total = datos.reduce(function (acc, d) { return acc + d.total; }, 0);
  const promedio = Math.round(total / n);
  const mejor = datos.reduce(function (m, d) { return d.total > m.total ? d : m; }, datos[0]);

  const chips = '<div class="chips-grafico">' +
    '<div class="chip-grafico"><span>Total</span><strong>' + abreviarPesos(total) + "</strong></div>" +
    '<div class="chip-grafico"><span>Promedio por día</span><strong>' + abreviarPesos(promedio) + "</strong></div>" +
    '<div class="chip-grafico"><span>Mejor día</span><strong>' + formatoDiaMes(mejor.fecha) + " · " + abreviarPesos(mejor.total) + "</strong></div>" +
    "</div>";

  const prom = promediosPorDiaSemana(todas);
  const mayor = prom.reduce(function (m, p) { return p.promedio > m.promedio ? p : m; }, prom[0]);
  let semanaHtml = '<p class="semana-nota">Cuando tengas más días registrados, aquí verás qué día de la semana se vende más.</p>';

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

const MENSAJES_MOTIVACION = [
  { icono: "💜", titulo: "Motivación", texto: "Cada cajetilla cuenta. Tu negocio avanza día a día, ¡y se nota!" },
  { icono: "🌟", titulo: "Motivación", texto: "Llevar las cuentas al día es la mitad del éxito. ¡Vas muy bien!" },
  { icono: "☕", titulo: "Motivación", texto: "Un cafecito, una sonrisa y a vender. ¡Que sea un gran día!" },
  { icono: "🚀", titulo: "Motivación", texto: "Los números ordenados de hoy son las buenas decisiones de mañana." },
  { icono: "🌸", titulo: "Motivación", texto: "Acuérdate de descansar un ratito en el día. Trabajas mucho y lo mereces." },
  { icono: "💪", titulo: "Motivación", texto: "Cada día registrado es un paso más hacia un negocio más ordenado." },
  { icono: "✨", titulo: "Motivación", texto: "Hoy es un buen día para vender y para sonreír." },
  { icono: "🍀", titulo: "Motivación", texto: "Los clientes de siempre son un tesoro. Un saludo amable hace la diferencia." },
  { icono: "🧮", titulo: "Motivación", texto: "Anotar todo a diario evita que los números se escapen. ¡Sigue así!" },
  { icono: "🌈", titulo: "Motivación", texto: "Después de un día lento viene uno mejor. ¡Arriba!" },
  { icono: "🎯", titulo: "Motivación", texto: "Dejar todo anotado antes de cerrar. ¡Tú puedes!" }
];

function acumularVentasPorRango(registros, hoy, minDias, maxDias) {
  const mapa = {};
  registros.forEach(function (r) {
    const d = diasEntre(r.fecha, hoy);
    if (d >= minDias && d <= maxDias) {
      (r.ventas || []).forEach(function (v) {
        (v.items || []).forEach(function (it) {
          mapa[it.nombre] = (mapa[it.nombre] || 0) + (Number(it.cantidad) || 0);
        });
      });
    }
  });
  return mapa;
}

// Orden de prioridad solicitado:
// 1: estadistica | 2: alerta | 3: aviso | 4: recomendacion | 5: motivacion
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
  const ajustesApp = typeof obtenerAjustesApp === "function"
    ? obtenerAjustesApp()
    : { umbralStockBajo: STOCK_BAJO, recordarJueves: true, recordarViernes: true };
  const umbralStock = ajustesApp.umbralStockBajo !== undefined ? Number(ajustesApp.umbralStockBajo) : STOCK_BAJO;

  const mapaVentas = {};
  todas.forEach(function (v) { mapaVentas[v.fecha] = v.total; });

  // ----- 1. ESTADÍSTICAS -----
  const semanaActual = todas.filter(function (v) { const d = diasEntre(v.fecha, hoy); return d >= 0 && d <= 6; });
  const semanaAnterior = todas.filter(function (v) { const d = diasEntre(v.fecha, hoy); return d >= 7 && d <= 13; });
  const totalActual = semanaActual.reduce(function (a, v) { return a + v.total; }, 0);
  const totalAnterior = semanaAnterior.reduce(function (a, v) { return a + v.total; }, 0);

  if (totalActual > 0) {
    let texto = "En los últimos 7 días vendiste " + formatoPesos(totalActual) + ".";
    if (totalAnterior > 0) {
      const pct = Math.round(Math.abs(totalActual - totalAnterior) / totalAnterior * 100);
      texto += pct === 0
        ? " Es casi igual que los 7 días anteriores."
        : " Eso es un " + pct + "% " + (totalActual > totalAnterior ? "más" : "menos") + " que los 7 días anteriores.";
    }
    const mejorSemana = semanaActual.reduce(function (m, v) { return v.total > m.total ? v : m; }, semanaActual[0]);
    texto += " Tu mejor día fue " + formatoFechaCorta(mejorSemana.fecha) + ".";
    agregar(1, "estadistica", "📊", "Estadística · Resumen semanal", texto);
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
        agregar(1, "estadistica", "📈", "Estadística · Día destacado",
          "Hoy vendiste más de lo normal para un " + NOMBRES_DIA[diaHoy].toLowerCase() + " (promedio " + formatoPesos(Math.round(prom)) + ").");
      } else if (razon <= 0.6) {
        agregar(1, "estadistica", "📉", "Estadística · Día tranquilo",
          "Hoy las ventas están bajo lo habitual para un " + NOMBRES_DIA[diaHoy].toLowerCase() + " (promedio " + formatoPesos(Math.round(prom)) + ").");
      }
    }
  }

  const promSemana = promediosPorDiaSemana(todas)[diaHoy];
  if (promSemana.cantidad >= 2) {
    agregar(1, "estadistica", "📅", "Estadística · " + NOMBRES_DIA[diaHoy],
      "Los " + pluralDia(NOMBRES_DIA[diaHoy]) + " vendes en promedio " + formatoPesos(Math.round(promSemana.promedio)) + ".");
  }

  let cursor = mapaVentas[hoy] ? hoy : sumarDiasISO(hoy, -1);
  let racha = 0;
  while (mapaVentas[cursor]) {
    racha++;
    cursor = sumarDiasISO(cursor, -1);
  }
  if (racha >= 3) {
    agregar(1, "estadistica", "🔥", "Estadística · Racha activa",
      "Llevas " + racha + " días seguidos con ventas anotadas. ¡Excelente constancia!");
  }

  if (todas.length >= 5) {
    const record = todas.reduce(function (m, v) { return v.total > m.total ? v : m; }, todas[0]);
    agregar(1, "estadistica", "🏆", "Estadística · Récord", record.fecha === hoy
      ? "Hoy es tu mejor día registrado: " + formatoPesos(record.total) + ". ¡Felicitaciones!"
      : "Tu mejor día registrado fue " + formatoFechaCorta(record.fecha) + " con " + formatoPesos(record.total) + ".");
  }

  // ----- 2. ALERTAS -----
  if (saldo < 0) {
    agregar(2, "alerta", "🚨", "Alerta · Saldo negativo",
      "Tu saldo está en negativo (" + formatoPesos(saldo) + "). Revisa si falta anotar alguna venta o si hay un gasto o pedido mal ingresado.");
  }

  if (todas.length > 0 && hora >= 20 && !mapaVentas[hoy]) {
    agregar(2, "alerta", "⏰", "Alerta · Cierre pendiente",
      "Todavía no hay ventas anotadas hoy. Cuando cierres el día, ingrésalas en Registro.");
  }

  if (todas.length > 0) {
    const primera = todas[0].fecha;
    const faltantes = [];
    for (let i = 1; i <= 6; i++) {
      const f = sumarDiasISO(hoy, -i);
      if (f > primera && !mapaVentas[f]) faltantes.push(f);
    }
    if (faltantes.length) {
      const nombres = faltantes.slice(0, 3).reverse().map(formatoFechaCorta).join(", ");
      agregar(2, "alerta", "⚠️", "Alerta · Días sin registro",
        "No hay ventas registradas en: " + nombres + ". Si ese día no abriste, puedes ignorar este aviso.");
    }
  }

  // ----- 3. AVISOS -----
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

  const pedidoRegistradoHoy = registros.some(function (r) {
    return (r.pedidos || []).some(function (p) { return (p.fecha || r.fecha) === hoy; });
  });

  if (diaHoy === 3 && ajustesApp.recordarJueves !== false) {
    agregar(3, "aviso", "🗓️", "Aviso · Mañana jueves",
      "Hola Yasna, mañana jueves toca hacer pedido. Aprovecha de revisar qué cajetillas están faltando.");
  }

  if (diaHoy === 4 && ajustesApp.recordarJueves !== false) {
    agregar(3, "aviso", "🛒", "Aviso · Día de pedido", pedidoRegistradoHoy
      ? "Ya registraste un pedido hoy, ¡excelente!"
      : "¿Ya hiciste el pedido de hoy? Revisa tu stock y las marcas con más movimiento antes de enviar.");
  }

  if (diaHoy === 5 && ajustesApp.recordarViernes !== false) {
    agregar(3, "aviso", "📦", "Aviso · Llegada de pedido", pedidoRegistradoHoy
      ? "¡Qué bien! Ya ingresaste el pedido de hoy y tu stock quedó actualizado."
      : "¿Lista para ingresar el pedido de hoy? Cuando llegue, anótalo en Nuevo pedido para sumar el stock.");
  }

  if (hayStock && bajos.length) {
    const partes = bajos.slice(0, 5).map(function (p) {
      const s = Number(inv[p.id]) || 0;
      return p.nombre + (s === 0 ? " (agotado)" : " (" + s + ")");
    });
    agregar(3, "aviso", "🔔", "Aviso · Stock bajo",
      "Quedan pocas unidades de: " + partes.join(", ") + (bajos.length > 5 ? " y " + (bajos.length - 5) + " más" : "") + ".");
  } else if (!hayStock && todas.length > 0) {
    agregar(3, "aviso", "📦", "Aviso · Inventario en 0",
      "Todavía no hay stock cargado en la app. Puedes cargarlo registrando un pedido o desde Menú y ajustes > Stock inicial.");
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
      agregar(3, "aviso", "🛒", "Aviso · Tiempo sin pedido",
        "Hace " + dias + " días que no registras un pedido. Revisa el stock y anota lo que necesites.");
    }
  } else if (todas.length > 0) {
    agregar(3, "aviso", "🛒", "Aviso · Sin pedidos aún",
      "Aún no hay pedidos registrados en la app. Cuando llegue mercadería, anótala en Nuevo pedido.");
  }

  if (ahora.getMonth() === 11) {
    agregar(3, "aviso", "🎄", "Aviso · Temporada de fiestas",
      "En diciembre suele haber más movimiento. Es buen momento para revisar el stock con tiempo.");
  }

  // ----- 4. RECOMENDACIONES -----
  const vAct = acumularVentasPorRango(registros, hoy, 0, 6);
  const vAnt = acumularVentasPorRango(registros, hoy, 7, 13);
  const ordenadosAct = Object.keys(vAct).sort(function (a, b) { return vAct[b] - vAct[a]; });

  if (ordenadosAct.length > 0) {
    const estrella = ordenadosAct[0];
    agregar(4, "recomendacion", "💡", "Recomendación · Cigarro estrella",
      estrella + " lidera los últimos 7 días con " + vAct[estrella] + " un. Considera pedir más cantidad en tu próximo pedido.");
  }

  if (ordenadosAct.length > 1) {
    const menor = ordenadosAct[ordenadosAct.length - 1];
    agregar(4, "recomendacion", "🌿", "Recomendación · Menor rotación",
      menor + " tuvo menor movimiento (" + vAct[menor] + " un.) esta semana; quizás convenga pedir un poco menos.");
  }

  const nombresProd = new Set(Object.keys(vAct).concat(Object.keys(vAnt)));
  const subieron = [];
  const bajaron = [];
  nombresProd.forEach(function (nombre) {
    const act = vAct[nombre] || 0;
    const ant = vAnt[nombre] || 0;
    if (act > ant && act > 0) subieron.push({ nombre: nombre, act: act, diff: act - ant });
    if (act < ant) bajaron.push({ nombre: nombre, act: act, diff: ant - act });
  });
  subieron.sort(function (a, b) { return b.diff - a.diff; });
  bajaron.sort(function (a, b) { return b.diff - a.diff; });

  if (subieron.length) {
    agregar(4, "recomendacion", "📌", "Recomendación · En alza",
      "Subieron las ventas de " + subieron.slice(0, 2).map(function (x) { return x.nombre + " (" + x.act + " un.)"; }).join(" y ") + ". Asegura su stock.");
  }
  if (bajaron.length) {
    agregar(4, "recomendacion", "📝", "Recomendación · Ajuste de compra",
      "Bajaron respecto a la semana pasada: " + bajaron.slice(0, 2).map(function (x) { return x.nombre + " (" + x.act + " un.)"; }).join(" y ") + ". Evalúa ajustar su pedido.");
  }

  // ----- 5. MOTIVACIÓN -----
  const diaDelAnio = Math.floor((ahora - new Date(ahora.getFullYear(), 0, 0)) / 86400000);
  const m1 = MENSAJES_MOTIVACION[diaDelAnio % MENSAJES_MOTIVACION.length];
  const m2 = MENSAJES_MOTIVACION[(diaDelAnio + 5) % MENSAJES_MOTIVACION.length];
  agregar(5, "motivacion", m1.icono, m1.titulo, m1.texto);
  if (m2 !== m1) agregar(5, "motivacion", m2.icono, m2.titulo, m2.texto);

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
      '<div class="ia-pie">Toca para ver el siguiente mensaje · ' + (indiceMensaje + 1) + "/" + mensajesActuales.length + "</div>" +
    "</div>";
}

function asegurarBloquesInicio() {
  if (document.getElementById("bloques-inicio")) return true;
  const bloqueStock = document.querySelector("#pantalla-inicio .bloque-stock-desplegable");
  if (!bloqueStock || !bloqueStock.parentElement) return false;

  const bloques = document.createElement("div");
  bloques.id = "bloques-inicio";
  bloques.innerHTML =
    '<section class="panel-ia tipo-motivacion" id="panel-ia" role="button" tabindex="0" aria-label="Panel de mensajes"></section>' +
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

  bloqueStock.parentElement.insertBefore(bloques, bloqueStock);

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