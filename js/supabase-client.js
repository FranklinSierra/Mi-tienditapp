// Capa de datos: Supabase + copia local (localStorage) para funcionar sin internet.
// Expone window.Tienda.db con funciones async; toda la UI vive en js/app.js.
(function () {
  "use strict";
  var K_ITEMS = "tienda_items_cache_v1";
  var K_LIST = "tienda_list_cache_v1";
  var cfg = window.TIENDA_CONFIG || {};
  var client = null;
  var online = navigator.onLine;

  if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && cfg.SUPABASE_URL.indexOf("TU-PROYECTO") === -1) {
    client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  }

  function load(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null } catch (e) { return null } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} }

  function isConfigured() { return !!client; }

  function setOnline(v) { online = v }
  function isOnline() { return online && navigator.onLine }

  async function fetchItems() {
    if (!client) return load(K_ITEMS) || [];
    try {
      var res = await client.from("items").select("*").order("name");
      if (res.error) throw res.error;
      save(K_ITEMS, res.data);
      return res.data;
    } catch (e) {
      return load(K_ITEMS) || [];
    }
  }

  async function fetchList() {
    if (!client) return load(K_LIST) || [];
    try {
      var res = await client.from("pendientes").select("*").order("created_at", { ascending: false });
      if (res.error) throw res.error;
      save(K_LIST, res.data);
      return res.data;
    } catch (e) {
      return load(K_LIST) || [];
    }
  }

  function cacheItems(items) { save(K_ITEMS, items) }
  function cacheList(list) { save(K_LIST, list) }
  function cachedItems() { return load(K_ITEMS) || [] }
  function cachedList() { return load(K_LIST) || [] }

  async function verifyPin(pin) {
    if (!client) throw new Error("Falta configurar Supabase (js/config.js)");
    var res = await client.rpc("verify_pin", { p_pin: pin });
    if (res.error) throw res.error;
    return !!res.data;
  }

  async function setPin(oldPin, newPin) {
    var res = await client.rpc("set_pin", { p_old_pin: oldPin, p_new_pin: newPin });
    if (res.error) throw res.error;
    return res.data;
  }

  async function addItem(pin, item) {
    var res = await client.rpc("add_item", {
      p_pin: pin, p_name: item.name, p_price: item.price, p_category: item.category, p_note: item.note
    });
    if (res.error) throw res.error;
    return res.data;
  }

  async function updateItem(pin, id, item) {
    var res = await client.rpc("update_item", {
      p_pin: pin, p_id: id, p_name: item.name, p_price: item.price, p_category: item.category, p_note: item.note
    });
    if (res.error) throw res.error;
    return res.data;
  }

  async function deleteItem(pin, id) {
    var res = await client.rpc("delete_item", { p_pin: pin, p_id: id });
    if (res.error) throw res.error;
  }

  async function importItems(pin, rows) {
    var res = await client.rpc("import_items", { p_pin: pin, p_rows: rows });
    if (res.error) throw res.error;
    return res.data;
  }

  async function addTodo(todo) {
    if (!client) throw new Error("Sin conexión");
    var res = await client.from("pendientes").insert(todo).select().single();
    if (res.error) throw res.error;
    return res.data;
  }

  async function updateTodo(id, patch) {
    if (!client) throw new Error("Sin conexión");
    var res = await client.from("pendientes").update(patch).eq("id", id);
    if (res.error) throw res.error;
  }

  async function deleteTodo(id) {
    if (!client) throw new Error("Sin conexión");
    var res = await client.from("pendientes").delete().eq("id", id);
    if (res.error) throw res.error;
  }

  async function clearDoneTodos() {
    if (!client) throw new Error("Sin conexión");
    var res = await client.from("pendientes").delete().eq("done", true);
    if (res.error) throw res.error;
  }

  function subscribeRealtime(onItemsChange, onListChange) {
    if (!client) return function () {};
    var channel = client
      .channel("tienda-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "items" }, onItemsChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "pendientes" }, onListChange)
      .subscribe();
    return function () { client.removeChannel(channel) };
  }

  window.Tienda = window.Tienda || {};
  window.Tienda.db = {
    isConfigured: isConfigured,
    isOnline: isOnline,
    setOnline: setOnline,
    fetchItems: fetchItems,
    fetchList: fetchList,
    cacheItems: cacheItems,
    cacheList: cacheList,
    cachedItems: cachedItems,
    cachedList: cachedList,
    verifyPin: verifyPin,
    setPin: setPin,
    addItem: addItem,
    updateItem: updateItem,
    deleteItem: deleteItem,
    importItems: importItems,
    addTodo: addTodo,
    updateTodo: updateTodo,
    deleteTodo: deleteTodo,
    clearDoneTodos: clearDoneTodos,
    subscribeRealtime: subscribeRealtime
  };
})();
