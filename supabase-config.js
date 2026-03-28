/**
 * ============================================================
 * SUPABASE-CONFIG.JS - Configuração do Cliente Supabase
 * ============================================================
 * 
 * Este arquivo configura e inicializa o cliente Supabase para
 * comunicação com o backend do SurgiNote.
 * 
 * O Supabase fornece:
 * - Banco de dados PostgreSQL
 * - Autenticação de usuários
 * - Row Level Security (RLS)
 * - API REST e Realtime
 * 
 * IMPORTANTE: Estas credenciais são seguras para uso no frontend
 * pois utilizam a chave anônima (anon key), que respeita as
 * políticas de segurança RLS configuradas no banco de dados.
 */

// ============================================================
// CONFIGURAÇÃO DO PROJETO SUPABASE
// ============================================================
// URL do projeto Supabase - Endpoint da API
// Obtido no dashboard do Supabase em: Settings > API > Project URL
const SUPABASE_URL = 'https://ryyuxphxxelvbsewcgbt.supabase.co';

// Chave anônima (anon key) do Supabase
// Esta chave é segura para uso público pois respeita as políticas RLS
// Obtida no dashboard do Supabase em: Settings > API > Project API keys
const SUPABASE_ANON_KEY = 'sb_publishable_WMZl1Qmc4ZOA6y8oQGG-aQ_rAop8Njv';

// ============================================================
// INICIALIZAÇÃO DO CLIENTE
// ============================================================
// Cria uma instância do cliente Supabase com URL e chave anônima
// O cliente será usado por todos os módulos da aplicação para
// autenticação e operações no banco de dados
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ============================================================
// EXPORTAÇÃO GLOBAL
// ============================================================
// Torna o cliente disponível globalmente como window.supabaseClient
// Permite que outros scripts (auth.js, notas.js) acessem o cliente
window.supabaseClient = supabaseClient;
