(function () {
  "use strict";
  var db = window.Tienda.db;
  var items = [], list = [], owner = false, ownerPin = "", cat = "Todas", editId = null;

  function $(id) { return document.getElementById(id) }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }
  function norm(s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim() }
  var fmt = new Intl.NumberFormat("es-CO");
  function money(n) { return n == null ? "Sin precio" : "$ " + fmt.format(n) }
  function toast(t) { var e = $("toast"); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true }, 2200) }
  function copy(text, okMsg) {
    try { navigator.clipboard.writeText(text).then(function () { toast(okMsg) }, function () { toast("No se pudo copiar") }) } catch (e) { toast("No se pudo copiar") }
  }

  function cats() {
    var m = {}; items.forEach(function (i) { if (i.category) m[i.category] = 1 });
    return Object.keys(m).sort(function (a, b) { return a.localeCompare(b, "es") });
  }

  function renderChips() {
    var box = $("chips"); box.textContent = "";
    ["Todas"].concat(cats()).forEach(function (c) {
      var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.textContent = c;
      b.setAttribute("aria-pressed", String(c === cat));
      b.onclick = function () { cat = c; renderChips(); renderItems() };
      box.appendChild(b);
    });
    var dl = $("catList"); dl.textContent = "";
    cats().forEach(function (c) { var o = document.createElement("option"); o.value = c; dl.appendChild(o) });
  }

  function renderItems() {
    var tokens = norm($("q").value).split(/\s+/).filter(Boolean);
    var res = items.filter(function (i) {
      if (cat !== "Todas" && i.category !== cat) return false;
      var hay = norm(i.name + " " + (i.category || ""));
      return tokens.every(function (t) { return hay.indexOf(t) > -1 });
    }).sort(function (a, b) { return a.name.localeCompare(b.name, "es") });

    $("count").textContent = res.length + (res.length === 1 ? " artículo" : " artículos");
    $("ownerNote").textContent = owner ? "Modo dueño activo" : "";
    $("ownerTools").hidden = !owner;

    var ul = $("items"); ul.textContent = "";
    if (!res.length) {
      var li = document.createElement("li"); li.className = "empty";
      li.appendChild(document.createTextNode('No encontré "' + $("q").value + '".'));
      var q = $("q").value.trim();
      if (owner && q) { var b = document.createElement("button"); b.type = "button"; b.textContent = 'Crear "' + q + '"'; b.onclick = function () { openEdit(null, q) }; li.appendChild(document.createElement("br")); li.appendChild(b) }
      else if (q) { var b2 = document.createElement("button"); b2.type = "button"; b2.textContent = "Agregar a pendientes"; b2.onclick = function () { addTodo(q) }; li.appendChild(document.createElement("br")); li.appendChild(b2) }
      ul.appendChild(li); return;
    }
    res.forEach(function (i) {
      var li = document.createElement("li"); li.className = "item";
      var name = document.createElement("div"); name.className = "name"; name.textContent = i.name;
      var c = document.createElement("div"); c.className = "cat"; c.textContent = (i.category || "Sin categoría") + (i.note ? " · " + i.note : "");
      var p = document.createElement("div"); p.className = "price" + (i.price == null ? " none" : ""); p.textContent = money(i.price);
      var left = document.createElement("div"); left.appendChild(name); left.appendChild(c);
      var act = document.createElement("div"); act.className = "actions";
      var add = document.createElement("button"); add.type = "button"; add.className = "add"; add.textContent = "+ Faltante"; add.onclick = function () { addTodo(i.name) };
      act.appendChild(add);
      if (owner) { var ed = document.createElement("button"); ed.type = "button"; ed.textContent = "Editar precio"; ed.onclick = function () { openEdit(i.id) }; act.appendChild(ed) }
      li.appendChild(left); li.appendChild(p); li.appendChild(act); ul.appendChild(li);
    });
  }

  function renderList() {
    var ul = $("todo"); ul.textContent = "";
    list.forEach(function (t) {
      var li = document.createElement("li"); if (t.done) li.className = "done";
      var lab = document.createElement("label");
      var cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!t.done;
      cb.onchange = function () { setTodoDone(t.id, cb.checked) };
      var sp = document.createElement("span"); sp.textContent = t.text;
      if (t.note) { var nn = document.createElement("em"); nn.className = "nt"; nn.textContent = t.note; sp.appendChild(document.createTextNode(" ")); sp.appendChild(nn) }
      lab.appendChild(cb); lab.appendChild(sp);
      var x = document.createElement("button"); x.type = "button"; x.className = "x"; x.textContent = "×"; x.setAttribute("aria-label", "Quitar " + t.text);
      x.onclick = function () { removeTodo(t.id) };
      li.appendChild(lab); li.appendChild(x); ul.appendChild(li);
    });
    var pend = list.filter(function (t) { return !t.done }).length;
    var b = $("badge"); b.textContent = pend; b.hidden = !pend;
    $("todoEmpty").hidden = list.length > 0;
    $("listTools").hidden = list.length === 0;
  }

  async function addTodo(text, note) {
    text = text.trim(); if (!text) return;
    var dup = list.some(function (t) { return !t.done && norm(t.text) === norm(text) });
    if (dup) { toast("Ya está en pendientes"); return }
    var optimistic = { id: uid(), text: text, done: false, note: note || "" };
    list.unshift(optimistic); db.cacheList(list); renderList();
    try {
      var saved = await db.addTodo({ text: text, done: false, note: note || "" });
      optimistic.id = saved.id; db.cacheList(list);
      toast("Agregado a pendientes");
    } catch (e) {
      toast("Sin conexión: se agregó solo en este celular");
    }
  }

  async function setTodoDone(id, done) {
    var t = list.filter(function (o) { return o.id === id })[0];
    if (t) { t.done = done; db.cacheList(list); renderList() }
    try { await db.updateTodo(id, { done: done }) } catch (e) { toast("Sin conexión: no se guardó en la nube") }
  }

  async function removeTodo(id) {
    list = list.filter(function (o) { return o.id !== id }); db.cacheList(list); renderList();
    try { await db.deleteTodo(id) } catch (e) { toast("Sin conexión: no se borró en la nube") }
  }

  function show(which) {
    var p = which === "p";
    $("viewPrecios").hidden = !p; $("viewLista").hidden = p;
    $("tabPrecios").setAttribute("aria-selected", String(p)); $("tabLista").setAttribute("aria-selected", String(!p));
  }
  $("tabPrecios").onclick = function () { show("p") };
  $("tabLista").onclick = function () { show("l") };
  $("q").addEventListener("input", renderItems);
  $("addForm").addEventListener("submit", function (e) { e.preventDefault(); addTodo($("todoText").value); $("todoText").value = "" });
  $("clearDone").onclick = async function () {
    list = list.filter(function (t) { return !t.done }); db.cacheList(list); renderList();
    try { await db.clearDoneTodos() } catch (e) { toast("Sin conexión: no se borró en la nube") }
  };
  $("copyList").onclick = function () {
    var txt = list.filter(function (t) { return !t.done }).map(function (t) { return "- " + t.text }).join("\n");
    copy(txt || "(sin pendientes)", "Lista copiada");
  };

  /* Modo dueño */
  $("ownerBtn").onclick = function () {
    if (owner) { owner = false; ownerPin = ""; $("ownerBtn").setAttribute("aria-pressed", "false"); $("ownerBtn").textContent = "Modo dueño"; renderItems(); return }
    $("pinIn").value = ""; $("pinErr").textContent = ""; $("pinOv").hidden = false; $("pinIn").focus();
  };
  $("pinCancel").onclick = function () { $("pinOv").hidden = true };
  $("pinForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var pin = $("pinIn").value;
    if (!db.isConfigured()) { $("pinErr").textContent = "Falta configurar Supabase (js/config.js)."; return }
    try {
      var ok = await db.verifyPin(pin);
      if (ok) {
        owner = true; ownerPin = pin; $("pinOv").hidden = true;
        $("ownerBtn").setAttribute("aria-pressed", "true"); $("ownerBtn").textContent = "Salir de dueño";
        renderItems();
      } else {
        $("pinErr").textContent = "PIN incorrecto. Prueba de nuevo.";
      }
    } catch (err) {
      $("pinErr").textContent = "Sin conexión: no se pudo verificar el PIN.";
    }
  });

  $("changePinBtn").onclick = function () { $("newPinIn").value = ""; $("newPinIn2").value = ""; $("changePinErr").textContent = ""; $("changePinOv").hidden = false };
  $("changePinCancel").onclick = function () { $("changePinOv").hidden = true };
  $("changePinForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var p1 = $("newPinIn").value, p2 = $("newPinIn2").value;
    if (!p1 || p1 !== p2) { $("changePinErr").textContent = "Los dos PIN deben coincidir."; return }
    try {
      await db.setPin(ownerPin, p1);
      ownerPin = p1; $("changePinOv").hidden = true; toast("PIN actualizado");
    } catch (err) {
      $("changePinErr").textContent = "No se pudo cambiar el PIN. Intenta de nuevo.";
    }
  });

  /* Crear y editar */
  function openEdit(id, prefill) {
    editId = id; var it = id ? items.filter(function (i) { return i.id === id })[0] : null;
    $("editTitle").textContent = it ? "Editar artículo" : "Nuevo artículo";
    $("fName").value = it ? it.name : (prefill || ""); $("fPrice").value = it && it.price != null ? it.price : ""; $("fNote").value = it ? (it.note || "") : ""; $("fCat").value = it ? (it.category || "") : (cat !== "Todas" ? cat : "");
    $("editErr").textContent = ""; $("editDel").hidden = !it; $("editDel").textContent = "Borrar"; $("editDel").dataset.sure = "";
    $("editOv").hidden = false; (it ? $("fPrice") : $("fName")).focus();
  }
  $("newBtn").onclick = function () { openEdit(null) };
  $("editCancel").onclick = function () { $("editOv").hidden = true };
  $("editDel").onclick = async function () {
    var b = $("editDel");
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Toca para confirmar"; return }
    try {
      await db.deleteItem(ownerPin, editId);
      items = items.filter(function (i) { return i.id !== editId }); db.cacheItems(items);
      $("editOv").hidden = true; persistLocal(); toast("Artículo borrado");
    } catch (err) { $("editErr").textContent = "No se pudo borrar (revisa tu conexión)." }
  };
  $("editForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var n = $("fName").value.trim(), raw = $("fPrice").value.replace(/\D/g, ""), p = raw === "" ? null : parseInt(raw, 10), c = $("fCat").value.trim(), nt = $("fNote").value.trim();
    if (!n) { $("editErr").textContent = "Escribe el nombre del artículo."; return }
    if ($("fPrice").value.trim() !== "" && raw === "") { $("editErr").textContent = "Escribe el precio con números, por ejemplo 1500."; return }
    var clash = items.some(function (i) { return i.id !== editId && norm(i.name) === norm(n) });
    if (clash) { $("editErr").textContent = "Ya existe un artículo con ese nombre."; return }
    try {
      var saved;
      if (editId) { saved = await db.updateItem(ownerPin, editId, { name: n, price: p, category: c, note: nt }); }
      else { saved = await db.addItem(ownerPin, { name: n, price: p, category: c, note: nt }); }
      if (editId) { items.forEach(function (i) { if (i.id === editId) { i.name = n; i.price = p; i.category = c; i.note = nt } }) }
      else { items.push(saved) }
      db.cacheItems(items); $("editOv").hidden = true; persistLocal(); toast("Guardado");
    } catch (err) { $("editErr").textContent = "No se pudo guardar (revisa tu conexión o el PIN)." }
  });
  function persistLocal() { if (cat !== "Todas" && cats().indexOf(cat) < 0) cat = "Todas"; renderChips(); renderItems() }

  /* CSV */
  function parseCsv(text) {
    var rows = [], lines = text.replace(/^﻿/, "").split(/\r?\n/);
    var sep = (lines[0] || "").indexOf(";") > -1 ? ";" : ((lines[0] || "").indexOf("\t") > -1 ? "\t" : ",");
    lines.forEach(function (line) {
      if (!line.trim()) return;
      var out = [], cur = "", q = false;
      for (var k = 0; k < line.length; k++) {
        var ch = line[k];
        if (ch === '"') { if (q && line[k + 1] === '"') { cur += '"'; k++ } else q = !q }
        else if (ch === sep && !q) { out.push(cur); cur = "" }
        else cur += ch;
      }
      out.push(cur); rows.push(out.map(function (s) { return s.trim() }));
    });
    return rows;
  }
  $("importBtn").onclick = function () { $("csvFile").click() };
  $("csvFile").onchange = function () {
    var f = $("csvFile").files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = async function () {
      var rows = parseCsv(String(r.result));
      if (rows.length && /^(articulo|nombre|name)$/.test(norm(rows[0][0] || ""))) rows.shift();
      var payload = rows.map(function (row) {
        return { name: row[0], price: (row[1] || "").replace(/\D/g, "") || null, category: row[2] || "", note: row[3] || "" };
      }).filter(function (r) { return r.name });
      if (!payload.length) { toast("El archivo no tiene filas válidas"); return }
      try {
        var result = await db.importItems(ownerPin, payload);
        items = await db.fetchItems(); persistLocal();
        toast(result.added + " nuevos, " + result.updated + " actualizados");
      } catch (err) { toast("No se pudo importar (revisa tu conexión o el PIN)") }
    };
    r.readAsText(f); $("csvFile").value = "";
  };
  $("copyCsvBtn").onclick = function () {
    var csv = "nombre,precio,categoria,nota\n" + items.map(function (i) { return '"' + i.name.replace(/"/g, '""') + '",' + (i.price == null ? "" : i.price) + ',"' + (i.category || "").replace(/"/g, '""') + '","' + (i.note || "").replace(/"/g, '""') + '"' }).join("\n");
    copy(csv, "CSV copiado");
  };

  /* Cerrar hojas al tocar fuera */
  ["editOv", "pinOv", "changePinOv"].forEach(function (id) { $(id).addEventListener("click", function (e) { if (e.target === $(id)) $(id).hidden = true }) });

  /* Conexion */
  function updateConnDot() {
    var dot = $("connDot"); var on = navigator.onLine;
    dot.className = "conn-dot" + (on ? "" : " off"); dot.title = on ? "Conectado" : "Sin conexión (usando copia local)";
  }
  window.addEventListener("online", function () { db.setOnline(true); updateConnDot(); refreshFromServer() });
  window.addEventListener("offline", function () { db.setOnline(false); updateConnDot() });

  async function refreshFromServer() {
    items = await db.fetchItems(); list = await db.fetchList();
    renderChips(); renderItems(); renderList();
  }

  async function init() {
    updateConnDot();
    items = db.cachedItems(); list = db.cachedList();
    renderChips(); renderItems(); renderList();
    await refreshFromServer();
    db.subscribeRealtime(
      function () { refreshFromServer() },
      function () { refreshFromServer() }
    );
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("service-worker.js").catch(function () {});
    }
  }

  init();
})();
