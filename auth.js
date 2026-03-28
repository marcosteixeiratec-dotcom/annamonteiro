/**
 * ============================================================
 * AUTH.JS - Módulo de Gerenciamento de Autenticação
 * ============================================================
 * 
 * Este módulo gerencia toda a autenticação do usuário no SurgiNote,
 * incluindo login, logout, verificação de sessão e recuperação
 * do usuário atual. Utiliza o Supabase Auth para autenticação segura.
 * 
 * Funcionalidades:
 * - Login com email e senha
 * - Verificação de sessão ativa
 * - Logout e limpeza de sessão
 * - Recuperação de usuário atual
 * - Persistência de sessão no localStorage (backup)
 */

/**
 * Classe AuthManager - Gerencia operações de autenticação
 * @class
 * 
 * Esta classe encapsula todas as operações relacionadas à autenticação,
 * fornecendo uma API simples para login, logout e gerenciamento de sessão.
 * A sessão é armazenada no localStorage como fallback quando o Supabase
 * não consegue recuperar a sessão automaticamente.
 */
class AuthManager {
    /**
     * Construtor da classe AuthManager
     * Inicializa a conexão com o cliente Supabase
     */
    constructor() {
        // Obtém a instância do cliente Supabase configurado em supabase-config.js
        this.supabase = window.supabaseClient;
    }

    /**
     * Realiza login do usuário com email e senha
     * 
     * @param {string} email - Email do usuário
     * @param {string} senha - Senha do usuário
     * @returns {Promise<Object>} Objeto com {success: boolean, data?: Object, error?: string}
     * 
     * Em caso de sucesso:
     * - Salva a sessão no localStorage para persistência
     * - Retorna os dados do usuário e sessão
     * 
     * Em caso de erro:
     * - Retorna mensagem de erro específica
     */
    async login(email, senha) {
        try {
            // Chama a API de login do Supabase
            const { data, error } = await this.supabase.auth.signInWithPassword({
                email: email,
                password: senha
            });

            // Se houver erro na autenticação, lança exceção
            if (error) {
                throw error;
            }

            // Salva sessão no localStorage para persistência entre sessões
            // Isso permite que o usuário permaneça logado após fechar o navegador
            if (data.session) {
                localStorage.setItem('supabase_session', JSON.stringify(data.session));
            }

            return { success: true, data };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Verifica se existe uma sessão ativa do usuário
     * 
     * @returns {Promise<Object>} Objeto com {hasSession: boolean, session?: Object, error?: string}
     * 
     * Primeiro tenta recuperar a sessão do Supabase (método mais confiável).
     * Se não encontrar, tenta recuperar do localStorage (método de fallback).
     * Isso garante que o usuário não seja deslogado inesperadamente.
     */
    async checkSession() {
        try {
            // Tenta recuperar sessão do Supabase primeiro
            const { data: { session }, error } = await this.supabase.auth.getSession();
            
            if (error) throw error;
            
            // Se não houver sessão ativa no Supabase, tenta recuperar do localStorage
            if (!session) {
                const savedSession = localStorage.getItem('supabase_session');
                if (savedSession) {
                    return { hasSession: true, session: JSON.parse(savedSession) };
                }
                return { hasSession: false };
            }
            
            return { hasSession: true, session };
        } catch (error) {
            console.error('Erro ao verificar sessão:', error);
            return { hasSession: false, error: error.message };
        }
    }

    /**
     * Realiza logout do usuário
     * 
     * @returns {Promise<Object>} Objeto com {success: boolean, error?: string}
     * 
     * Encerra a sessão no Supabase e limpa o localStorage,
     * garantindo que não haja dados de sessão residual.
     */
    async logout() {
        try {
            // Chama a API de logout do Supabase
            const { error } = await this.supabase.auth.signOut();
            
            if (error) throw error;
            
            // Remove a sessão do localStorage para garantir limpeza completa
            localStorage.removeItem('supabase_session');
            
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Recupera os dados do usuário atualmente logado
     * 
     * @returns {Promise<Object>} Objeto com {user?: Object, error?: string}
     * 
     * Útil para exibir informações do usuário logado na interface,
     * como email, nome, etc.
     */
    async getCurrentUser() {
        try {
            // Obtém o usuário atual do Supabase
            const { data: { user }, error } = await this.supabase.auth.getUser();
            
            if (error) throw error;
            
            return { user };
        } catch (error) {
            return { user: null, error: error.message };
        }
    }
}

// ============================================================
// EXPORTAÇÃO GLOBAL
// ============================================================
// Cria uma instância única da classe AuthManager e a torna
// disponível globalmente para todas as páginas da aplicação.
// Isso permite acesso através de window.authManager em qualquer script.
window.authManager = new AuthManager();
