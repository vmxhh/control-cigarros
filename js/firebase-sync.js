(function () {
  const firebaseConfig = {
    apiKey: "AIzaSyBUcxxEwZMiaUFYXXqjds5Lvo5rpb4glcM",
    authDomain: "control-cigarros-limpio.firebaseapp.com",
    databaseURL: "https://control-cigarros-limpio-default-rtdb.firebaseio.com",
    projectId: "control-cigarros-limpio",
    storageBucket: "control-cigarros-limpio.firebasestorage.app",
    messagingSenderId: "830034831665",
    appId: "1:830034831665:web:e31f892e91bd57c1836810"
  };

  const RUTA_DATOS = "control_cigarros/yasna";

  if (typeof firebase === "undefined") {
    return;
  }

  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  const db = firebase.database();
  const refEstado = db.ref(RUTA_DATOS);

  let aplicandoRemoto = false;
  let temporizadorSubida = null;
  let ultimoHashRemoto = "";

  function construirEstadoLocal() {
    let inventario = {};
    try {
      inventario = JSON.parse(localStorage.getItem("inventario") || "{}");
    } catch (e) {
      inventario = {};
    }

    let registrosDias = [];
    try {
      const parsedDias = JSON.parse(localStorage.getItem("registrosDias") || "[]");
      registrosDias = Array.isArray(parsedDias) ? parsedDias : [];
    } catch (e) {
      registrosDias = [];
    }

    const catalogoProductos = Array.isArray(window.PRODUCTOS) ? window.PRODUCTOS : [];
    const ajustesApp = typeof obtenerAjustesApp === "function" ? obtenerAjustesApp() : {};
    const saldoGlobal = typeof obtenerSaldoGlobal === "function"
      ? obtenerSaldoGlobal()
      : (Number(localStorage.getItem("saldoGlobal") || "0") || 0);

    return {
      saldoGlobal: saldoGlobal,
      inventario: inventario,
      registrosDias: registrosDias,
      catalogoProductos: catalogoProductos,
      ajustesApp: ajustesApp,
      actualizadoEn: Date.now()
    };
  }

  function subirEstadoSiCorresponde() {
    if (aplicandoRemoto) return;
    clearTimeout(temporizadorSubida);
    temporizadorSubida = setTimeout(function () {
      const payload = construirEstadoLocal();
      ultimoHashRemoto = JSON.stringify({
        saldoGlobal: payload.saldoGlobal,
        inventario: payload.inventario,
        registrosDias: payload.registrosDias,
        catalogoProductos: payload.catalogoProductos,
        ajustesApp: payload.ajustesApp
      });
      refEstado.set(payload).catch(function () {});
    }, 250);
  }

  function aplicarEstadoRemoto(data) {
    if (!data || typeof data !== "object") return;

    const huella = JSON.stringify({
      saldoGlobal: data.saldoGlobal ?? 0,
      inventario: data.inventario || {},
      registrosDias: Array.isArray(data.registrosDias) ? data.registrosDias : [],
      catalogoProductos: Array.isArray(data.catalogoProductos) ? data.catalogoProductos : [],
      ajustesApp: data.ajustesApp || {}
    });

    if (huella === ultimoHashRemoto) return;
    ultimoHashRemoto = huella;

    aplicandoRemoto = true;
    try {
      if (data.saldoGlobal !== undefined) {
        localStorage.setItem("saldoGlobal", String(Number(data.saldoGlobal) || 0));
      }
      if (data.inventario && typeof data.inventario === "object") {
        localStorage.setItem("inventario", JSON.stringify(data.inventario));
      }
      if (Array.isArray(data.registrosDias)) {
        localStorage.setItem("registrosDias", JSON.stringify(data.registrosDias));
      }
      if (Array.isArray(data.catalogoProductos) && data.catalogoProductos.length > 0 && Array.isArray(window.PRODUCTOS)) {
        localStorage.setItem("catalogoProductos", JSON.stringify(data.catalogoProductos));
        window.PRODUCTOS.length = 0;
        data.catalogoProductos.forEach(function (item) {
          window.PRODUCTOS.push(item);
        });
      }
      if (data.ajustesApp && typeof data.ajustesApp === "object") {
        localStorage.setItem("ajustesApp", JSON.stringify(data.ajustesApp));
      }

      if (typeof cargarSaldoGlobal === "function") cargarSaldoGlobal();
      if (typeof mostrarInventario === "function") mostrarInventario();
      if (typeof renderizarHistorial === "function") renderizarHistorial();
      if (typeof actualizarPanelInicio === "function") actualizarPanelInicio();
    } finally {
      aplicandoRemoto = false;
    }
  }

  // Envuelve las funciones de guardado locales para sincronizar automáticamente
  const originalGuardarSaldo = window.guardarSaldoGlobal;
  if (typeof originalGuardarSaldo === "function") {
    window.guardarSaldoGlobal = function (nuevoSaldo) {
      originalGuardarSaldo(nuevoSaldo);
      subirEstadoSiCorresponde();
    };
  }

  const originalGuardarDias = window.guardarRegistrosDias;
  if (typeof originalGuardarDias === "function") {
    window.guardarRegistrosDias = function (lista) {
      originalGuardarDias(lista);
      subirEstadoSiCorresponde();
    };
  }

  const originalGuardarCatalogo = window.guardarCatalogoProductos;
  if (typeof originalGuardarCatalogo === "function") {
    window.guardarCatalogoProductos = function () {
      originalGuardarCatalogo();
      subirEstadoSiCorresponde();
    };
  }

  const originalGuardarAjustes = window.guardarAjustesApp;
  if (typeof originalGuardarAjustes === "function") {
    window.guardarAjustesApp = function (nuevosAjustes) {
      originalGuardarAjustes(nuevosAjustes);
      subirEstadoSiCorresponde();
    };
  }

  const originalSetItem = localStorage.setItem.bind(localStorage);
  localStorage.setItem = function (clave, valor) {
    originalSetItem(clave, valor);
    if (clave === "inventario" || clave === "saldoGlobal" || clave === "registrosDias" || clave === "catalogoProductos" || clave === "ajustesApp") {
      subirEstadoSiCorresponde();
    }
  };

  // Escucha cambios en tiempo real desde la nube
  refEstado.on("value", function (snapshot) {
    const val = snapshot.val();
    if (val) {
      aplicarEstadoRemoto(val);
    } else {
      // Si la base nueva está vacía, limpia cualquier resto antiguo local en vez de subirlo
      aplicandoRemoto = true;
      try {
        localStorage.removeItem("saldoGlobal");
        localStorage.removeItem("inventario");
        localStorage.removeItem("registrosDias");
        if (typeof cargarSaldoGlobal === "function") cargarSaldoGlobal();
        if (typeof mostrarInventario === "function") mostrarInventario();
        if (typeof renderizarHistorial === "function") renderizarHistorial();
        if (typeof actualizarPanelInicio === "function") actualizarPanelInicio();
      } finally {
        aplicandoRemoto = false;
      }
    }
  });
})();