/**
 * Cadastro de Hospitais - JavaScript
 */

class HospitaisManager {
    constructor() {
        this.supabase = window.supabaseClient;
        this.hospitais = [];
        
        this.modal = document.getElementById('modalHospital');
        this.form = document.getElementById('hospitalForm');
        this.toast = document.getElementById('toast');
        this.toastMessage = document.getElementById('toastMessage');
        
        this.init();
    }

    init() {
        this.configurarEventListeners();
        this.carregarHospitais();
    }

    configurarEventListeners() {
        // Botão novo hospital
        document.getElementById('btnNovoHospital').addEventListener('click', () => {
            this.abrirModal();
        });

        // Formulário
        this.form.addEventListener('submit', (e) => this.salvarHospital(e));

        // Fechar modal ao clicar fora
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.fecharModal();
        });

        // Atalho ESC
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.fecharModal();
        });
    }

    abrirModal(hospital = null) {
        const modalTitle = document.getElementById('modalTitle');
        
        if (hospital) {
            modalTitle.innerHTML = '<i class="fas fa-edit"></i> Editar Hospital';
            this.preencherFormulario(hospital);
        } else {
            modalTitle.innerHTML = '<i class="fas fa-plus-circle"></i> Novo Hospital';
            this.form.reset();
            document.getElementById('hospitalId').value = '';
        }

        this.modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    fecharModal() {
        this.modal.classList.remove('show');
        document.body.style.overflow = '';
        this.form.reset();
    }

    preencherFormulario(hospital) {
        document.getElementById('hospitalId').value = hospital.id;
        document.getElementById('nomeHospital').value = hospital.nome || '';
        document.getElementById('telefoneHospital').value = hospital.telefone || '';
        document.getElementById('emailHospital').value = hospital.email || '';
        document.getElementById('enderecoHospital').value = hospital.endereco || '';
        document.getElementById('observacoesHospital').value = hospital.observacoes || '';
    }

    async salvarHospital(e) {
        e.preventDefault();

        const btnSalvar = document.getElementById('btnSalvarHospital');
        btnSalvar.disabled = true;
        btnSalvar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';

        try {
            const { data: { user } } = await this.supabase.auth.getUser();
            const formData = new FormData(this.form);
            const id = formData.get('hospitalId');

            const dados = {
                user_id: user ? user.id : null,
                nome: formData.get('nomeHospital'),
                telefone: formData.get('telefoneHospital') || null,
                email: formData.get('emailHospital') || null,
                endereco: formData.get('enderecoHospital') || null,
                observacoes: formData.get('observacoesHospital') || null,
                updated_at: new Date().toISOString()
            };

            let resultado;

            if (id) {
                resultado = await this.supabase
                    .from('hospitais')
                    .update(dados)
                    .eq('id', id)
                    .select();
            } else {
                dados.created_at = new Date().toISOString();
                resultado = await this.supabase
                    .from('hospitais')
                    .insert([dados])
                    .select();
            }

            if (resultado.error) {
                if (resultado.error.code === '42P01') {
                    this.salvarLocalStorage(dados, id);
                } else {
                    throw resultado.error;
                }
            } else {
                this.mostrarToast(id ? 'Hospital atualizado!' : 'Hospital cadastrado!');
                this.fecharModal();
                this.carregarHospitais();
            }

        } catch (error) {
            console.error('Erro ao salvar:', error);
            this.mostrarToast('Erro ao salvar. Dados salvos localmente.');
            this.salvarLocalStorage(Object.fromEntries(new FormData(this.form)), id);
        } finally {
            btnSalvar.disabled = false;
            btnSalvar.innerHTML = '<i class="fas fa-save"></i> Salvar Hospital';
        }
    }

    salvarLocalStorage(dados, id = null) {
        let hospitais = JSON.parse(localStorage.getItem('hospitais') || '[]');

        if (id) {
            const index = hospitais.findIndex(h => h.id === id);
            if (index >= 0) {
                hospitais[index] = { ...hospitais[index], ...dados };
            }
        } else {
            dados.id = 'local_' + Date.now();
            hospitais.push(dados);
        }

        localStorage.setItem('hospitais', JSON.stringify(hospitais));
        this.mostrarToast('Hospital salvo localmente!');
        this.fecharModal();
        this.carregarHospitais();
    }

    async carregarHospitais() {
        try {
            const { data, error } = await this.supabase
                .from('hospitais')
                .select('*')
                .order('nome');

            if (error && error.code === '42P01') {
                this.hospitais = JSON.parse(localStorage.getItem('hospitais') || '[]');
            } else {
                this.hospitais = data || [];
            }

            this.renderizarHospitais();

        } catch (error) {
            console.error('Erro ao carregar:', error);
            this.hospitais = JSON.parse(localStorage.getItem('hospitais') || '[]');
            this.renderizarHospitais();
        }
    }

    renderizarHospitais() {
        const container = document.getElementById('listaHospitais');
        const totalBadge = document.getElementById('totalHospitais');

        totalBadge.textContent = `${this.hospitais.length} hospital(is) cadastrado(s)`;

        if (this.hospitais.length === 0) {
            container.innerHTML = `
                <div class="empty-message">
                    <i class="fas fa-hospital-alt"></i>
                    <p>Nenhum hospital cadastrado</p>
                    <span>Clique em "Novo Hospital" para cadastrar o primeiro.</span>
                </div>
            `;
            return;
        }

        container.innerHTML = this.hospitais.map(hospital => `
            <div class="hospital-item">
                <div class="hospital-info">
                    <h4><i class="fas fa-hospital"></i> ${hospital.nome}</h4>
                    <div class="hospital-detalhes">
                        ${hospital.telefone ? `
                            <span><i class="fas fa-phone"></i> ${hospital.telefone}</span>
                        ` : ''}
                        ${hospital.email ? `
                            <span><i class="fas fa-envelope"></i> ${hospital.email}</span>
                        ` : ''}
                        ${hospital.endereco ? `
                            <span><i class="fas fa-map-marker-alt"></i> ${hospital.endereco}</span>
                        ` : ''}
                    </div>
                    ${hospital.observacoes ? `
                        <div class="hospital-observacoes">
                            <strong><i class="fas fa-info-circle"></i> Observações:</strong>
                            ${hospital.observacoes}
                        </div>
                    ` : ''}
                </div>
                <div class="hospital-actions">
                    <button class="btn-icon edit" onclick="window.hospitaisManager.editarHospital('${hospital.id}')" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon delete" onclick="window.hospitaisManager.excluirHospital('${hospital.id}')" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }

    editarHospital(id) {
        const hospital = this.hospitais.find(h => h.id === id);
        if (hospital) {
            this.abrirModal(hospital);
        }
    }

    async excluirHospital(id) {
        if (!confirm('Deseja realmente excluir este hospital?\n\nNota: Cirurgias agendadas neste hospital não serão excluídas.')) return;

        try {
            const { error } = await this.supabase
                .from('hospitais')
                .delete()
                .eq('id', id);

            if (error) {
                let hospitais = JSON.parse(localStorage.getItem('hospitais') || '[]');
                hospitais = hospitais.filter(h => h.id !== id);
                localStorage.setItem('hospitais', JSON.stringify(hospitais));
            }

            this.mostrarToast('Hospital excluído!');
            this.carregarHospitais();

        } catch (error) {
            console.error('Erro ao excluir:', error);
        }
    }

    mostrarToast(mensagem) {
        this.toastMessage.textContent = mensagem;
        this.toast.classList.add('show');

        setTimeout(() => {
            this.toast.classList.remove('show');
        }, 3000);
    }
}

// Funções globais
function fecharModalHospital() {
    if (window.hospitaisManager) {
        window.hospitaisManager.fecharModal();
    }
}

// Inicialização
window.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('hospitalForm')) {
        window.hospitaisManager = new HospitaisManager();
    }
});
