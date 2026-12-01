// MotoLink · Panel de la base (PMV concierge)
// Todo se guarda en el navegador (localStorage). No hay servidor ni cuentas.

const VERSION = "v1.0 · 2026-11-28";
const CLAVE_REAL = "motolink_pedidos_v1";
const CLAVE_DEMO = "motolink_demo_v1";
const CLAVE_AJUSTES = "motolink_ajustes_v1";
const CLAVE_MODO = "motolink_modo_v1";

// Criterios fijados antes de la prueba (Test Card v2)
const UMBRAL_TPA = 40;          // % de pedidos elegibles pagados antes
const MAX_MEDIANA = 3;          // minutos de verificación
const MIN_ELEGIBLES = 20;       // sin esto no se concluye
const MIN_COBERTURA = 80;       // % de elegibles a los que se ofreció el pago

const CAMPOS = [
  "codigo", "fecha", "hora_registro", "comercio", "monto", "rango_monto", "solo_efectivo",
  "monto_conocido", "elegible", "relacion", "ofrecido", "motivo_no_oferta", "respuesta",
  "hora_comprobante", "verificado", "hora_confirmacion", "min_verificacion", "aviso_repartidor",
  "fondo_entregado", "pago_final", "motivo_rechazo", "incidencia", "estado", "version", "demo",
];

// ---------- almacenamiento ----------
function leer(clave, porDefecto) {
  try {
    const v = localStorage.getItem(clave);
    return v ? JSON.parse(v) : porDefecto;
  } catch (e) {
    return porDefecto;
  }
}
function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch (e) {
    aviso("No se pudo guardar en este navegador. Exporta el CSV para no perder datos.");
    return false;
  }
}

let modo = leer(CLAVE_MODO, "real");
let ajustes = leer(CLAVE_AJUSTES, { base: "", cuenta: "" });
const clavePedidos = () => (modo === "demo" ? CLAVE_DEMO : CLAVE_REAL);
let pedidos = leer(clavePedidos(), []);
const persistir = () => guardar(clavePedidos(), pedidos);

// ---------- utilidades ----------
const $ = (s) => document.querySelector(s);
const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const ahora = () => new Date().toTimeString().slice(0, 5);
const valorRadio = (n) => (document.querySelector(`input[name="${n}"]:checked`) || {}).value || "";
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function aviso(texto) {
  const t = $("#toast");
  t.textContent = texto;
  t.classList.add("show");
  clearTimeout(aviso._t);
  aviso._t = setTimeout(() => t.classList.remove("show"), 2600);
}

function rangoMonto(m) {
  if (!m) return "sin dato";
  if (m <= 150) return "<=150";
  if (m <= 300) return "151-300";
  return ">300";
}

function minutosEntre(h1, h2) {
  const [a, b] = h1.split(":").map(Number);
  const [c, d] = h2.split(":").map(Number);
  return c * 60 + d - (a * 60 + b);
}

function siguienteCodigo() {
  const pref = modo === "demo" ? "D-" : "B-";
  const n = pedidos.filter((p) => p.codigo.startsWith(pref)).length + 1;
  return pref + String(n).padStart(3, "0");
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    aviso("Mensaje copiado. Pégalo en WhatsApp.");
  } catch (e) {
    aviso("No se pudo copiar automáticamente. Selecciona el texto y cópialo.");
  }
}

function nombreBase() {
  return ajustes.base || "la base";
}

function mensajeOferta(p) {
  const cuenta = ajustes.cuenta || "[cuenta de la base]";
  return `Hola. Tu pedido de ${p.comercio || "este comercio"} cuesta $${p.monto} (el envío se paga en efectivo al recibir).\n` +
    `Puedes pagar el pedido ahora por transferencia a ${cuenta}, o pagar todo en efectivo al recibir. Las dos opciones son válidas.\n` +
    `Si falta algo, te devolvemos la diferencia hoy mismo.\n` +
    `${nombreBase()} está probando esta forma de pago con estudiantes de la UTHH; tus datos no se publican.`;
}

function mensajeRepartidor(p) {
  return `Pedido ${p.codigo}: PAGADO y verificado en la cuenta de ${nombreBase()}.\n` +
    `No pongas tu dinero: recoge el fondo de compras ($${p.monto}) antes de ir al comercio.`;
}

// ---------- pestañas ----------
document.querySelectorAll(".tab").forEach((b) =>
  b.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === b));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === "tab-" + b.dataset.tab));
    if (b.dataset.tab === "pedidos") pintarPedidos();
    if (b.dataset.tab === "metricas") pintarMetricas();
  })
);

// ---------- 1. nuevo pedido ----------
function evaluarElegibilidad() {
  const ef = valorRadio("f-efectivo");
  const co = valorRadio("f-conocido");
  const el = $("#elegibilidad");
  if (!ef || !co) { el.textContent = ""; return; }
  el.textContent = ef === "si" && co === "si"
    ? "Elegible: se debe ofrecer el pago anticipado."
    : "No elegible: se registra, pero no se ofrece el pago anticipado.";
}
document.querySelectorAll('input[name="f-efectivo"], input[name="f-conocido"]').forEach((r) =>
  r.addEventListener("change", evaluarElegibilidad)
);

$("#form-nuevo").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const err = $("#error-nuevo");
  const comercio = $("#f-comercio").value.trim();
  const monto = Number($("#f-monto").value);
  const ef = valorRadio("f-efectivo");
  const co = valorRadio("f-conocido");
  const rel = valorRadio("f-relacion");

  if (!ef || !co || !rel) { err.textContent = "Contesta las tres preguntas antes de registrar."; return; }
  if (co === "si" && (!monto || monto <= 0)) { err.textContent = "Escribe el monto del pedido: dijiste que se conoce."; return; }
  if (/\d{7,}/.test(comercio)) { err.textContent = "Parece que escribiste un teléfono o número de cuenta. Quítalo."; return; }
  err.textContent = "";

  const elegible = ef === "si" && co === "si";
  const p = {
    codigo: siguienteCodigo(), fecha: hoy(), hora_registro: ahora(), comercio,
    monto: co === "si" ? monto : "", rango_monto: co === "si" ? rangoMonto(monto) : "sin dato",
    solo_efectivo: ef, monto_conocido: co, elegible: elegible ? "si" : "no", relacion: rel,
    ofrecido: "", motivo_no_oferta: "", respuesta: "", hora_comprobante: "", verificado: "",
    hora_confirmacion: "", min_verificacion: "", aviso_repartidor: "no", fondo_entregado: "",
    pago_final: "", motivo_rechazo: "", incidencia: "", estado: "abierto", version: VERSION,
    demo: modo === "demo" ? "si" : "no",
  };
  pedidos.push(p);
  persistir();
  ev.target.reset();
  evaluarElegibilidad();
  aviso(`Pedido ${p.codigo} registrado (${elegible ? "elegible" : "no elegible"}).`);
  document.querySelector('.tab[data-tab="pedidos"]').click();
});

// ---------- 2. pedidos y pago ----------
function tag(texto, tipo) {
  return `<span class="tag ${tipo}">${esc(texto)}</span>`;
}

function htmlPedido(p, i) {
  const cerrado = p.estado === "cerrado";
  let h = `<div class="pedido ${cerrado ? "cerrado" : ""}" data-i="${i}">
    <div class="pedido-head">
      <div><span class="codigo">${esc(p.codigo)}</span>
        ${p.elegible === "si" ? tag("Elegible", "si") : tag("No elegible", "na")}
        ${p.pago_final === "anticipado" ? tag("Pagado antes", "si") : ""}
        ${p.pago_final === "contra_entrega" ? tag("Efectivo al recibir", "no") : ""}
        ${p.pago_final === "cancelado" ? tag("Cancelado", "na") : ""}
        ${cerrado ? tag("Cerrado", "na") : ""}
      </div>
      <div class="muted">${esc(p.fecha)} ${esc(p.hora_registro)} · ${esc(p.comercio || "comercio sin descripción")} · ${p.monto ? "$" + esc(p.monto) : "monto desconocido"} · cliente ${esc(p.relacion)}</div>
    </div>`;

  if (cerrado) {
    if (p.min_verificacion !== "") h += `<p class="muted">Verificación: ${esc(p.min_verificacion)} min</p>`;
    if (p.incidencia) h += `<p class="muted">Incidencia: ${esc(p.incidencia)}</p>`;
    return h + `<button class="btn" data-acc="reabrir">Reabrir para corregir</button></div>`;
  }

  if (p.elegible !== "si") {
    return h + `<div class="paso"><p class="muted">No se ofrece el pago anticipado. Ciérralo cuando se entregue.</p>
      <button class="btn" data-acc="cerrar-simple">Cerrar pedido</button></div></div>`;
  }

  // Paso A: oferta
  h += `<div class="paso"><h4>A · Ofrecer el pago</h4>
    <div class="msg">${esc(mensajeOferta(p))}</div>
    <button class="btn" data-acc="copiar-oferta">Copiar mensaje</button>`;
  if (!p.ofrecido) {
    h += `<button class="btn primary" data-acc="ofrecido-si">Ya se envió la oferta</button>
      <button class="btn" data-acc="ofrecido-no">No se ofreció</button>`;
  } else if (p.ofrecido === "no") {
    h += `<p class="muted">No se ofreció: ${esc(p.motivo_no_oferta)}. El pedido sigue en el denominador.</p>`;
  } else {
    h += `<p class="muted">Oferta enviada.</p>`;
  }
  h += `</div>`;

  // Paso B: respuesta del cliente
  if (p.ofrecido === "si" && !p.respuesta) {
    h += `<div class="paso"><h4>B · ¿Qué eligió el cliente?</h4>
      <button class="btn primary" data-acc="resp-transferencia">Mandó comprobante de transferencia</button>
      <button class="btn" data-acc="resp-efectivo">Prefiere efectivo</button>
      <button class="btn" data-acc="resp-sin">No contestó</button></div>`;
  }

  // Paso C: verificación en la cuenta
  if (p.respuesta === "transferencia" && !p.verificado) {
    h += `<div class="paso"><h4>C · Revisar la cuenta de la base</h4>
      <p class="muted">Comprobante recibido a las ${esc(p.hora_comprobante)}. Abre la banca de la base antes de confirmar.</p>
      <div class="inline">
        <label>Hora en que se vio el dinero<input type="time" data-campo="hora_conf" value="${ahora()}"></label>
        <button class="btn ok" data-acc="verif-si">El dinero sí está en la cuenta</button>
        <button class="btn danger" data-acc="verif-no">No aparece el depósito</button>
      </div></div>`;
  }

  // Paso D: aviso al repartidor y fondo
  if (p.verificado === "si") {
    h += `<div class="paso"><h4>D · Avisar al repartidor y entregar el fondo</h4>
      <p class="muted">Verificado en ${esc(p.min_verificacion)} min.</p>
      <div class="msg">${esc(mensajeRepartidor(p))}</div>
      <button class="btn" data-acc="copiar-repartidor">Copiar aviso</button>
      <label class="radio"><input type="checkbox" data-acc="fondo" ${p.fondo_entregado === "si" ? "checked" : ""}> El repartidor recibió el fondo de compras</label></div>`;
  }

  // Paso E: cierre
  const listo = p.ofrecido === "no" || ["efectivo", "sin_respuesta"].includes(p.respuesta) || p.verificado;
  h += `<div class="paso"><h4>E · Cerrar</h4>
    <div class="inline">
      <label>Motivo del cliente para no pagar antes (sus palabras, opcional)<input type="text" maxlength="120" data-campo="motivo" value="${esc(p.motivo_rechazo)}"></label>
      <label>Incidencia (faltante, devolución, reclamo…)<input type="text" maxlength="120" data-campo="incidencia" value="${esc(p.incidencia)}"></label>
    </div>
    <button class="btn primary" data-acc="cerrar" ${listo ? "" : "disabled"}>Cerrar pedido</button>
    <button class="btn" data-acc="cancelar">Pedido cancelado</button></div>`;
  return h + `</div>`;
}

function pintarPedidos() {
  const soloAbiertos = $("#solo-abiertos").checked;
  const lista = pedidos
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !soloAbiertos || p.estado !== "cerrado")
    .reverse();
  $("#lista-pedidos").innerHTML = lista.length
    ? lista.map(({ p, i }) => htmlPedido(p, i)).join("")
    : `<p class="hint">No hay pedidos ${soloAbiertos ? "abiertos" : "registrados"}. Registra uno en “Nuevo pedido”.</p>`;
}
$("#solo-abiertos").addEventListener("change", pintarPedidos);

$("#lista-pedidos").addEventListener("change", (ev) => {
  const caja = ev.target.closest(".pedido");
  if (!caja || ev.target.dataset.acc !== "fondo") return;
  pedidos[caja.dataset.i].fondo_entregado = ev.target.checked ? "si" : "no";
  persistir();
});

$("#lista-pedidos").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-acc]");
  const caja = ev.target.closest(".pedido");
  if (!b || !caja || b.tagName === "INPUT") return;
  const p = pedidos[caja.dataset.i];
  const campo = (n) => caja.querySelector(`[data-campo="${n}"]`);

  switch (b.dataset.acc) {
    case "copiar-oferta": copiar(mensajeOferta(p)); return;
    case "copiar-repartidor": copiar(mensajeRepartidor(p)); return;
    case "ofrecido-si": p.ofrecido = "si"; break;
    case "ofrecido-no": {
      const m = prompt("¿Por qué no se ofreció el pago? (ej. cliente con prisa, se olvidó)");
      if (m === null) return;
      if (!m.trim()) { aviso("Escribe el motivo: los pedidos no ofrecidos se reportan."); return; }
      p.ofrecido = "no"; p.motivo_no_oferta = m.trim(); p.pago_final = "contra_entrega";
      break;
    }
    case "resp-transferencia": p.respuesta = "transferencia"; p.hora_comprobante = ahora(); break;
    case "resp-efectivo": p.respuesta = "efectivo"; p.pago_final = "contra_entrega"; break;
    case "resp-sin": p.respuesta = "sin_respuesta"; p.pago_final = "contra_entrega"; break;
    case "verif-si": {
      const h = campo("hora_conf").value;
      if (!h) { aviso("Escribe la hora en que se vio el dinero."); return; }
      const min = minutosEntre(p.hora_comprobante, h);
      if (min < 0) { aviso("La hora de verificación no puede ser anterior al comprobante."); return; }
      p.verificado = "si"; p.hora_confirmacion = h; p.min_verificacion = min;
      p.pago_final = "anticipado"; p.aviso_repartidor = "si"; p.fondo_entregado = p.fondo_entregado || "no";
      break;
    }
    case "verif-no":
      if (!confirm("¿Confirmas que el dinero NO aparece en la cuenta? No se avisará “pagado” al repartidor y se ofrecerá pagar en efectivo.")) return;
      p.verificado = "no"; p.pago_final = "contra_entrega";
      p.incidencia = p.incidencia || "comprobante sin depósito";
      break;
    case "cerrar":
      p.motivo_rechazo = campo("motivo").value.trim();
      p.incidencia = campo("incidencia").value.trim();
      if (/\d{7,}/.test(p.motivo_rechazo + p.incidencia)) { aviso("Quita teléfonos o números de cuenta del texto."); return; }
      if (p.pago_final === "anticipado" && p.fondo_entregado !== "si" &&
          !confirm("El repartidor no recibió el fondo: puso su propio dinero. Se registrará como incidencia. ¿Cerrar así?")) return;
      if (p.pago_final === "anticipado" && p.fondo_entregado !== "si" && !p.incidencia) p.incidencia = "pagado sin fondo entregado";
      p.estado = "cerrado";
      break;
    case "cerrar-simple": p.estado = "cerrado"; break;
    case "cancelar":
      if (!confirm("¿Marcar el pedido como cancelado? Si era elegible, sigue contando en el denominador.")) return;
      p.pago_final = "cancelado"; p.estado = "cerrado";
      p.incidencia = p.incidencia || "pedido cancelado";
      break;
    case "reabrir": p.estado = "abierto"; break;
    default: return;
  }
  persistir();
  pintarPedidos();
});

// ---------- 3. métricas ----------
function mediana(v) {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const pct = (a, b) => (b ? ((a / b) * 100).toFixed(1) + " %" : "—");

function calcular(lista) {
  const eleg = lista.filter((p) => p.elegible === "si");
  const ofrec = eleg.filter((p) => p.ofrecido === "si");
  const pag = eleg.filter((p) => p.pago_final === "anticipado");
  const mins = pag.map((p) => Number(p.min_verificacion)).filter((n) => !isNaN(n));
  return {
    total: lista.length, elegibles: eleg.length, ofrecidos: ofrec.length, pagados: pag.length,
    tpa: eleg.length ? (pag.length / eleg.length) * 100 : null,
    cobertura: eleg.length ? (ofrec.length / eleg.length) * 100 : null,
    mediana: mediana(mins), nMin: mins.length,
    sinFondo: pag.filter((p) => p.fondo_entregado !== "si").length,
    sinDeposito: eleg.filter((p) => p.verificado === "no").length,
    abiertos: lista.filter((p) => p.estado !== "cerrado").length,
    incidencias: lista.filter((p) => p.incidencia).length,
  };
}

function textoDecision(m) {
  if (m.sinFondo > 0) return `Alerta de salvaguarda: ${m.sinFondo} pedido(s) pagado(s) sin fondo entregado. Revisar antes de seguir.`;
  if (m.elegibles < MIN_ELEGIBLES) return `Con ${m.elegibles} de ${MIN_ELEGIBLES} pedidos elegibles mínimos: <strong>no se concluye</strong>. El resultado es descriptivo.`;
  if (m.cobertura < MIN_COBERTURA) return `La oferta llegó solo al ${m.cobertura.toFixed(1)} % de los elegibles (mínimo ${MIN_COBERTURA} %): el resultado no permite la decisión prevista.`;
  if (m.tpa >= UMBRAL_TPA && m.mediana !== null && m.mediana <= MAX_MEDIANA) return "TPA y verificación cumplen: <strong>perseverar</strong> de forma limitada.";
  if (m.tpa >= UMBRAL_TPA) return "Los clientes pagan, pero verificar tarda más de 3 min: <strong>iterar</strong> la verificación.";
  return "TPA por debajo de 40 %: <strong>cambiar la hipótesis</strong> (pago anticipado no adoptado).";
}

function tablaDesglose(titulo, campo, valores) {
  const filas = valores.map((v) => {
    const g = pedidos.filter((p) => p.elegible === "si" && p[campo] === v);
    const pg = g.filter((p) => p.pago_final === "anticipado").length;
    return `<tr><td>${esc(v)}</td><td>${g.length}</td><td>${pg}</td><td>${pct(pg, g.length)}</td></tr>`;
  }).join("");
  return `<table><tr><th>${titulo}</th><th>Elegibles</th><th>Pagados antes</th><th>TPA</th></tr>${filas}</table>`;
}

function pintarMetricas() {
  const m = calcular(pedidos);
  const k = (v, l, f) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div><div class="f">${f}</div></div>`;
  $("#kpis").innerHTML =
    k(m.tpa === null ? "—" : m.tpa.toFixed(1) + " %", "TPA (métrica principal)", `${m.pagados} pagados antes ÷ ${m.elegibles} elegibles · umbral ≥ ${UMBRAL_TPA} %`) +
    k(m.mediana === null ? "—" : m.mediana + " min", "Mediana de verificación", `${m.nMin} pagos verificados · máximo ${MAX_MEDIANA} min`) +
    k(m.cobertura === null ? "—" : m.cobertura.toFixed(1) + " %", "Cobertura de la oferta", `${m.ofrecidos} ofrecidos ÷ ${m.elegibles} elegibles · mínimo ${MIN_COBERTURA} %`) +
    k(`${m.elegibles} / ${MIN_ELEGIBLES}`, "Elegibles vs. mínimo", `${m.total} pedidos registrados en total`) +
    k(m.sinFondo, "Pagados sin fondo (guardrail)", "Debe ser 0") +
    k(m.sinDeposito, "Comprobantes sin depósito", "No se marcaron como pagados");
  $("#decision").innerHTML = textoDecision(m) + (m.abiertos ? `<br><span style="opacity:.8">${m.abiertos} pedido(s) siguen abiertos.</span>` : "");
  $("#desgloses").innerHTML =
    tablaDesglose("Rango de monto", "rango_monto", ["<=150", "151-300", ">300"]) +
    tablaDesglose("Relación con el cliente", "relacion", ["frecuente", "ocasional"]);
}

// ---------- ajustes y datos ----------
$("#form-ajustes").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const cuenta = $("#a-cuenta").value.trim();
  if (/\d{8,}/.test(cuenta)) { aviso("No escribas el número completo de cuenta; usa solo la terminación."); return; }
  ajustes = { base: $("#a-base").value.trim(), cuenta };
  guardar(CLAVE_AJUSTES, ajustes);
  $("#ok-ajustes").textContent = "Guardado";
  setTimeout(() => ($("#ok-ajustes").textContent = ""), 2000);
});

function aCSV(lista) {
  const celda = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [CAMPOS.join(","), ...lista.map((p) => CAMPOS.map((c) => celda(p[c])).join(","))].join("\n");
}

function deCSV(texto) {
  const filas = [];
  let fila = [], campo = "", comillas = false;
  texto = texto.replace(/^﻿/, "");
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") { fila.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      fila.push(campo); filas.push(fila); fila = []; campo = "";
    } else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  const enc = filas.shift() || [];
  if (!enc.includes("codigo") || !enc.includes("elegible")) throw new Error("El archivo no tiene las columnas de la bitácora.");
  return filas.filter((f) => f.some((x) => x !== "")).map((f) => {
    const o = {};
    enc.forEach((h, i) => (o[h] = f[i] ?? ""));
    if (o.min_verificacion !== "") o.min_verificacion = Number(o.min_verificacion);
    return o;
  });
}

$("#btn-exportar").addEventListener("click", () => {
  if (!pedidos.length) { aviso("No hay registros para exportar."); return; }
  const blob = new Blob([aCSV(pedidos)], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `bitacora_motolink_${modo === "demo" ? "DEMO_" : ""}${hoy()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
});

$("#in-importar").addEventListener("change", async (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  try {
    const nuevos = deCSV(await f.text());
    if (!confirm(`Se reemplazarán los ${pedidos.length} registros actuales por ${nuevos.length} del archivo. ¿Continuar?`)) return;
    pedidos = nuevos;
    persistir();
    $("#msg-datos").textContent = `Importados ${nuevos.length} registros.`;
  } catch (e) {
    $("#msg-datos").textContent = "No se pudo importar: " + e.message;
  } finally {
    ev.target.value = "";
  }
});

$("#btn-borrar").addEventListener("click", () => {
  if (!confirm(`Se borrarán ${pedidos.length} registros de ${modo === "demo" ? "demostración" : "la prueba real"} en este navegador. Exporta antes el CSV. ¿Borrar?`)) return;
  pedidos = [];
  persistir();
  $("#msg-datos").textContent = "Registros borrados.";
});

function datosDemo() {
  const d = (codigo, comercio, monto, rel, extra) => Object.assign({
    codigo, fecha: "2026-01-15", hora_registro: "12:00", comercio, monto, rango_monto: rangoMonto(monto),
    solo_efectivo: "si", monto_conocido: "si", elegible: "si", relacion: rel, ofrecido: "si",
    motivo_no_oferta: "", respuesta: "", hora_comprobante: "", verificado: "", hora_confirmacion: "",
    min_verificacion: "", aviso_repartidor: "no", fondo_entregado: "", pago_final: "", motivo_rechazo: "",
    incidencia: "", estado: "cerrado", version: VERSION, demo: "si",
  }, extra);
  return [
    d("D-001", "tacos del mercado (ficticio)", 150, "frecuente", { respuesta: "transferencia", hora_comprobante: "12:05", verificado: "si", hora_confirmacion: "12:07", min_verificacion: 2, aviso_repartidor: "si", fondo_entregado: "si", pago_final: "anticipado" }),
    d("D-002", "tortas de la esquina (ficticio)", 120, "ocasional", { respuesta: "transferencia", hora_comprobante: "12:30", verificado: "no", pago_final: "contra_entrega", incidencia: "comprobante sin depósito" }),
    d("D-003", "farmacia (ficticio)", 320, "frecuente", { respuesta: "transferencia", hora_comprobante: "13:10", verificado: "si", hora_confirmacion: "13:14", min_verificacion: 4, aviso_repartidor: "si", fondo_entregado: "si", pago_final: "anticipado" }),
    d("D-004", "pollo asado (ficticio)", 240, "ocasional", { respuesta: "efectivo", pago_final: "contra_entrega", motivo_rechazo: "prefiero pagar cuando llegue" }),
    d("D-005", "papelería (ficticio)", 90, "ocasional", { ofrecido: "no", motivo_no_oferta: "la base olvidó enviar la plantilla", pago_final: "contra_entrega" }),
    d("D-006", "mandado sin monto (ficticio)", "", "frecuente", { monto_conocido: "no", elegible: "no", rango_monto: "sin dato", ofrecido: "" }),
    d("D-007", "comida corrida (ficticio)", 180, "frecuente", { estado: "abierto", ofrecido: "" }),
  ];
}

$("#btn-demo").addEventListener("click", () => {
  if (modo === "demo") {
    modo = "real";
    guardar(CLAVE_MODO, modo);
    pedidos = leer(CLAVE_REAL, []);
    aviso("Volviste a la bitácora real.");
  } else {
    modo = "demo";
    guardar(CLAVE_MODO, modo);
    pedidos = datosDemo();
    persistir();
    aviso("Datos ficticios cargados. La bitácora real no se modificó.");
  }
  pintarModo();
  pintarPedidos();
  pintarMetricas();
});

function pintarModo() {
  const demo = modo === "demo";
  $("#modo").textContent = demo ? "MODO DEMOSTRACIÓN" : "Bitácora real";
  $("#modo").classList.toggle("demo", demo);
  $("#aviso-demo").classList.toggle("hidden", !demo);
  $("#btn-demo").textContent = demo ? "Salir de la demostración" : "Cargar datos de demostración";
}

// ---------- inicio ----------
$("#version").textContent = VERSION;
$("#a-base").value = ajustes.base;
$("#a-cuenta").value = ajustes.cuenta;
pintarModo();
pintarPedidos();
