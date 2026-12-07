// Configuracion de Supabase.
// Pega aqui la URL y la "anon public key" de tu proyecto
// (Supabase Dashboard -> Project Settings -> API). Ninguna de las dos es secreta:
// estan pensadas para ir en codigo del navegador, la proteccion real la hace
// el PIN que se verifica en el servidor (ver supabase/schema.sql).
window.TIENDA_CONFIG = {
  SUPABASE_URL: "https://hgmwdzgjofzyjlhphmlu.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_hWwKNzCHa8t5xksvoMAiHQ_33DMr-uJ"
};
