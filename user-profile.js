/**
 * User Profile - Gerenciamento de foto do usuário
 * Carrega e exibe a foto do perfil do usuário na navbar
 */

class UserProfileManager {
    constructor() {
        this.fotoSelecionada = null;
        this.init();
    }

    init() {
        this.carregarFotoPerfil();
        this.configurarEventListeners();
    }

    /**
     * Configura os event listeners para o modal e upload
     */
    configurarEventListeners() {
        // Abrir modal ao clicar no ícone de usuário
        const btnUser = document.querySelector('.btn-user');
        if (btnUser) {
            btnUser.addEventListener('click', (e) => {
                e.preventDefault();
                this.abrirModal();
            });
        }

        // Input de arquivo
        const inputFoto = document.getElementById('inputFoto');
        if (inputFoto) {
            inputFoto.addEventListener('change', (e) => {
                this.handleFileSelect(e.target.files[0]);
            });
        }

        // Fechar modal ao clicar fora
        const modal = document.getElementById('modalPerfil');
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.fecharModal();
                }
            });
        }

        // ESC para fechar
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.fecharModal();
            }
        });
    }

    /**
     * Abre o modal de perfil
     */
    abrirModal() {
        const modal = document.getElementById('modalPerfil');
        const preview = document.getElementById('perfilPreview');
        const btnRemover = document.getElementById('btnRemoverFoto');
        const userPhoto = document.getElementById('userPhoto');

        if (!modal) return;

        // Carrega preview atual
        if (userPhoto && userPhoto.src && userPhoto.style.display !== 'none') {
            preview.innerHTML = `<img src="${userPhoto.src}" alt="Preview">`;
            if (btnRemover) btnRemover.style.display = 'block';
        } else {
            preview.innerHTML = '<i class="fas fa-user"></i>';
            if (btnRemover) btnRemover.style.display = 'none';
        }

        this.fotoSelecionada = null;
        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    /**
     * Fecha o modal de perfil
     */
    fecharModal() {
        const modal = document.getElementById('modalPerfil');
        const inputFoto = document.getElementById('inputFoto');

        if (modal) {
            modal.classList.remove('show');
            document.body.style.overflow = '';
        }

        // Limpa o input
        if (inputFoto) {
            inputFoto.value = '';
        }

        this.fotoSelecionada = null;
    }

    /**
     * Processa o arquivo selecionado
     * @param {File} file - Arquivo de imagem
     */
    handleFileSelect(file) {
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            this.mostrarToast('Por favor, selecione uma imagem válida');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            this.fotoSelecionada = e.target.result;
            this.atualizarPreview(this.fotoSelecionada);
        };
        reader.readAsDataURL(file);
    }

    /**
     * Atualiza o preview da foto
     * @param {string} src - URL ou base64 da imagem
     */
    atualizarPreview(src) {
        const preview = document.getElementById('perfilPreview');
        const btnRemover = document.getElementById('btnRemoverFoto');

        if (preview) {
            preview.innerHTML = `<img src="${src}" alt="Preview">`;
        }

        if (btnRemover) {
            btnRemover.style.display = 'block';
        }
    }

    /**
     * Salva a foto do perfil
     */
    salvarFoto() {
        if (!this.fotoSelecionada) {
            this.mostrarToast('Selecione uma foto primeiro');
            return;
        }

        // Salva no localStorage
        localStorage.setItem('user_profile_photo', this.fotoSelecionada);

        // Atualiza a navbar
        this.exibirFoto(this.fotoSelecionada);

        this.mostrarToast('Foto de perfil atualizada!');
        this.fecharModal();
    }

    /**
     * Remove a foto do perfil
     */
    removerFoto() {
        localStorage.removeItem('user_profile_photo');

        const userPhoto = document.getElementById('userPhoto');
        const userIcon = document.getElementById('userIcon');
        const preview = document.getElementById('perfilPreview');
        const btnRemover = document.getElementById('btnRemoverFoto');

        if (userPhoto) {
            userPhoto.style.display = 'none';
            userPhoto.src = '';
        }

        if (userIcon) {
            userIcon.style.display = 'block';
        }

        if (preview) {
            preview.innerHTML = '<i class="fas fa-user"></i>';
        }

        if (btnRemover) {
            btnRemover.style.display = 'none';
        }

        this.fotoSelecionada = null;
        this.mostrarToast('Foto removida');
    }

    /**
     * Carrega a foto do perfil do usuário
     */
    async carregarFotoPerfil() {
        const fotoLocal = localStorage.getItem('user_profile_photo');

        if (fotoLocal) {
            this.exibirFoto(fotoLocal);
            return;
        }

        // Tenta buscar do Supabase
        try {
            if (window.supabaseClient) {
                const { data: { user } } = await window.supabaseClient.auth.getUser();
                
                if (user && user.user_metadata && user.user_metadata.avatar_url) {
                    this.exibirFoto(user.user_metadata.avatar_url);
                    localStorage.setItem('user_profile_photo', user.user_metadata.avatar_url);
                    return;
                }
            }
        } catch (error) {
            console.log('Erro ao carregar foto do Supabase:', error);
        }

        // Se não houver foto, mantém o ícone visível
        this.mostrarIcone();
    }

    /**
     * Exibe a foto do usuário na navbar
     * @param {string} url - URL ou base64 da foto
     */
    exibirFoto(url) {
        const userPhoto = document.getElementById('userPhoto');
        const userIcon = document.getElementById('userIcon');

        if (userPhoto && userIcon) {
            userPhoto.src = url;
            userPhoto.style.display = 'block';
            userIcon.style.display = 'none';
        }
    }

    /**
     * Mostra o ícone padrão (quando não há foto)
     */
    mostrarIcone() {
        const userPhoto = document.getElementById('userPhoto');
        const userIcon = document.getElementById('userIcon');

        if (userPhoto && userIcon) {
            userPhoto.style.display = 'none';
            userIcon.style.display = 'block';
        }
    }

    /**
     * Mostra uma notificação toast
     * @param {string} mensagem - Mensagem a ser exibida
     */
    mostrarToast(mensagem) {
        const toast = document.getElementById('toast');
        const toastMessage = document.getElementById('toastMessage');

        if (toast && toastMessage) {
            toastMessage.textContent = mensagem;
            toast.classList.add('show');

            setTimeout(() => {
                toast.classList.remove('show');
            }, 3000);
        }
    }
}

// Inicializa quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', () => {
    window.userProfileManager = new UserProfileManager();
});
