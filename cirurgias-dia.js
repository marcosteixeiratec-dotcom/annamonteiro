/**
 * Cirurgias do Dia - JavaScript
 */

class CirurgiasDiaManager {
    constructor() {
        this.supabase = window.supabaseClient;
        this.cirurgias = [];
        this.filtroAtual = 'todas';
        this.dataAtual = new Date().toISOString().split('T')[0];

        this.modal = document.getElementById('modalCirurgia');
        this.form = document.getElementById('cirurgiaForm');
        this.toast = document.getElementById('toast');
        this.toastMessage = document.getElementById('toastMessage');

        this.init();
    }

    init() {
        this.configurarEventListeners();
        this.atualizarDataDisplay();
        this.carregarCirurgias();
    }

    configurarEventListeners() {
        // Botão nova cirurgia
        document.getElementById('btnNovaCirurgia').addEventListener('click', () => {
            this.abrirModal();
        });

        // Formulário
        this.form.addEventListener('submit', (e) => this.salvarCirurgia(e));

        // Filtros rápidos
        document.querySelectorAll('.filtro-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const filtro = e.currentTarget.dataset.filtro;
                this.aplicarFiltro(filtro);
            });
        });

        // Fechar modal ao clicar fora
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.fecharModal();
        });

        // Atalhos de teclado
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.fecharModal();
        });
    }

    atualizarDataDisplay() {
        const data = new Date().toLocaleDateString('pt-BR', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        document.getElementById('dataAtualDisplay').textContent = data;
    }

    abrirModal(cirurgia = null) {
        const modalTitle = document.getElementById('modalTitle');

        if (cirurgia) {
            modalTitle.innerHTML = '<i class="fas fa-edit"></i> Editar Cirurgia';
            this.preencherFormulario(cirurgia);
        } else {
            modalTitle.innerHTML = '<i class="fas fa-plus-circle"></i> Nova Cirurgia';
            this.form.reset();
            document.getElementById('cirurgiaId').value = '';
        }

        this.modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    fecharModal() {
        this.modal.classList.remove('show');
        document.body.style.overflow = '';
        this.form.reset();
    }

    preencherFormulario(cirurgia) {
        document.getElementById('cirurgiaId').value = cirurgia.id;
        document.getElementById('pacienteNome').value = cirurgia.paciente_nome || '';
        document.getElementById('prontuario').value = cirurgia.prontuario || '';
        document.getElementById('horaInicio').value = cirurgia.hora_inicio || '';
        document.getElementById('sala').value = cirurgia.sala || '';
        document.getElementById('prioridade').value = cirurgia.prioridade || 'normal';
        document.getElementById('procedimento').value = cirurgia.procedimento || '';
        document.getElementById('cirurgiaoPrincipal').value = cirurgia.cirurgiao_principal || '';
        document.getElementById('cirurgiaoAuxiliar').value = cirurgia.cirurgiao_auxiliar || '';
        document.getElementById('anestesista').value = cirurgia.anestesista || '';
        document.getElementById('tipoAnestesia').value = cirurgia.tipo_anestesia || '';
        document.getElementById('status').value = cirurgia.status || 'agendada';
        document.getElementById('convenio').value = cirurgia.convenio || '';
        document.getElementById('observacoes').value = cirurgia.observacoes || '';
    }

    async salvarCirurgia(e) {
        e.preventDefault();

        const btnSalvar = document.getElementById('btnSalvarCirurgia');
        btnSalvar.disabled = true;
        btnSalvar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';

        try {
            const { data: { user } } = await this.supabase.auth.getUser();
            const formData = new FormData(this.form);
            const id = formData.get('cirurgiaId');

            const dados = {
                user_id: user ? user.id : null,
                paciente_nome: formData.get('pacienteNome'),
                prontuario: formData.get('prontuario'),
                data_cirurgia: this.dataAtual,
                hora_inicio: formData.get('horaInicio'),
                sala: formData.get('sala'),
                prioridade: formData.get('prioridade'),
                procedimento: formData.get('procedimento'),
                cirurgiao_principal: formData.get('cirurgiaoPrincipal'),
                cirurgiao_auxiliar: formData.get('cirurgiaoAuxiliar') || null,
                anestesista: formData.get('anestesista') || null,
                tipo_anestesia: formData.get('tipoAnestesia') || null,
                status: formData.get('status'),
                convenio: formData.get('convenio') || null,
                observacoes: formData.get('observacoes') || null,
                updated_at: new Date().toISOString()
            };

            let resultado;

            if (id) {
                resultado = await this.supabase
                    .from('cirurgias_agendadas')
                    .update(dados)
                    .eq('id', id)
                    .select();
            } else {
                dados.created_at = new Date().toISOString();
                resultado = await this.supabase
                    .from('cirurgias_agendadas')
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
                this.mostrarToast(id ? 'Cirurgia atualizada!' : 'Cirurgia agendada!');
                this.fecharModal();
                this.carregarCirurgias();
            }

        } catch (error) {
            console.error('Erro ao salvar:', error);
            this.mostrarToast('Erro ao salvar. Dados salvos localmente.');
            this.salvarLocalStorage(Object.fromEntries(new FormData(this.form)), id);
        } finally {
            btnSalvar.disabled = false;
            btnSalvar.innerHTML = '<i class="fas fa-save"></i> Salvar Cirurgia';
        }
    }

    salvarLocalStorage(dados, id = null) {
        let cirurgias = JSON.parse(localStorage.getItem('cirurgias_agendadas') || '[]');

        if (id) {
            const index = cirurgias.findIndex(c => c.id === id);
            if (index >= 0) {
                cirurgias[index] = { ...cirurgias[index], ...dados };
            }
        } else {
            dados.id = 'local_' + Date.now();
            cirurgias.push(dados);
        }

        localStorage.setItem('cirurgias_agendadas', JSON.stringify(cirurgias));
        this.mostrarToast('Cirurgia salva localmente!');
        this.fecharModal();
        this.carregarCirurgias();
    }

    async carregarCirurgias() {
        try {
            const { data, error } = await this.supabase
                .from('cirurgias_agendadas')
                .select('*')
                .eq('data_cirurgia', this.dataAtual)
                .order('hora_inicio');

            if (error && error.code === '42P01') {
                this.cirurgias = JSON.parse(localStorage.getItem('cirurgias_agendadas') || '[]')
                    .filter(c => c.data_cirurgia === this.dataAtual);
            } else {
                this.cirurgias = data || [];
            }

            this.atualizarStats();
            this.renderizarCirurgias();

        } catch (error) {
            console.error('Erro ao carregar:', error);
            this.cirurgias = JSON.parse(localStorage.getItem('cirurgias_agendadas') || '[]')
                .filter(c => c.data_cirurgia === this.dataAtual);
            this.atualizarStats();
            this.renderizarCirurgias();
        }
    }

    atualizarStats() {
        const total = this.cirurgias.length;
        const urgentes = this.cirurgias.filter(c => c.prioridade === 'urgente').length;
        const concluidas = this.cirurgias.filter(c => c.status === 'concluida').length;

        document.getElementById('totalCirurgias').textContent = total;
        document.getElementById('totalUrgentes').textContent = urgentes;
        document.getElementById('totalConcluidas').textContent = concluidas;
    }

    aplicarFiltro(filtro) {
        this.filtroAtual = filtro;

        // Atualiza botões ativos
        document.querySelectorAll('.filtro-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.filtro === filtro) {
                btn.classList.add('active');
            }
        });

        this.renderizarCirurgias();
    }

    renderizarCirurgias() {
        const container = document.getElementById('listaCirurgiasDia');

        let cirurgiasFiltradas = this.cirurgias;

        if (this.filtroAtual !== 'todas') {
            if (this.filtroAtual === 'urgente') {
                cirurgiasFiltradas = this.cirurgias.filter(c => c.prioridade === 'urgente');
            } else if (this.filtroAtual === 'sala1') {
                cirurgiasFiltradas = this.cirurgias.filter(c => c.sala === '1');
            } else if (this.filtroAtual === 'sala2') {
                cirurgiasFiltradas = this.cirurgias.filter(c => c.sala === '2');
            } else {
                cirurgiasFiltradas = this.cirurgias.filter(c => c.status === this.filtroAtual);
            }
        }

        if (cirurgiasFiltradas.length === 0) {
            container.innerHTML = `
                <div class="empty-message">
                    <i class="fas fa-calendar-day"></i>
                    <p>Nenhuma cirurgia encontrada</p>
                    <span>Não há cirurgias para o filtro selecionado.</span>
                </div>
            `;
            return;
        }

        container.innerHTML = cirurgiasFiltradas.map(cirurgia => this.criarCardCirurgia(cirurgia)).join('');
    }

    criarCardCirurgia(cirurgia) {
        const statusClass = cirurgia.status;
        const prioridadeClass = cirurgia.prioridade;

        return `
            <div class="cirurgia-item ${statusClass} ${prioridadeClass}">
                <div class="cirurgia-header">
                    <div class="cirurgia-hora">
                        <i class="fas fa-clock"></i>
                        <span>${cirurgia.hora_inicio ? cirurgia.hora_inicio.substring(0, 5) : '--:--'}</span>
                    </div>
                    <div class="cirurgia-badges">
                        <span class="badge badge-sala">Sala ${cirurgia.sala}</span>
                        ${cirurgia.prioridade === 'urgente' ? '<span class="badge badge-prioridade urgente">Urgente</span>' : ''}
                        <span class="badge badge-status">${this.formatarStatus(cirurgia.status)}</span>
                    </div>
                </div>
                <div class="cirurgia-body">
                    <div class="cirurgia-paciente">
                        <i class="fas fa-user-injured"></i>
                        ${cirurgia.paciente_nome}
                    </div>
                    <div class="cirurgia-procedimento">${cirurgia.procedimento}</div>
                    <div class="cirurgia-info">
                        <span><i class="fas fa-id-card"></i> ${cirurgia.prontuario}</span>
                        ${cirurgia.convenio ? `<span><i class="fas fa-hospital"></i> ${cirurgia.convenio}</span>` : ''}
                    </div>
                </div>
                <div class="cirurgia-footer">
                    <div class="cirurgia-equipe">
                        <span><i class="fas fa-user-md"></i> ${cirurgia.cirurgiao_principal}</span>
                        ${cirurgia.anestesista ? `<span><i class="fas fa-syringe"></i> ${cirurgia.anestesista}</span>` : ''}
                    </div>
                    <div class="cirurgia-actions">
                        <button class="btn-icon edit" onclick="window.cirurgiasManager.editarCirurgia('${cirurgia.id}')" title="Editar">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon delete" onclick="window.cirurgiasManager.excluirCirurgia('${cirurgia.id}')" title="Excluir">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    formatarStatus(status) {
        const labels = {
            agendada: 'Agendada',
            confirmada: 'Confirmada',
            em_andamento: 'Em Andamento',
            concluida: 'Concluída',
            cancelada: 'Cancelada',
            suspensa: 'Suspensa'
        };
        return labels[status] || status;
    }

    editarCirurgia(id) {
        const cirurgia = this.cirurgias.find(c => c.id === id);
        if (cirurgia) {
            this.abrirModal(cirurgia);
        }
    }

    async excluirCirurgia(id) {
        if (!confirm('Deseja realmente excluir esta cirurgia?')) return;

        try {
            const { error } = await this.supabase
                .from('cirurgias_agendadas')
                .delete()
                .eq('id', id);

            if (error) {
                let cirurgias = JSON.parse(localStorage.getItem('cirurgias_agendadas') || '[]');
                cirurgias = cirurgias.filter(c => c.id !== id);
                localStorage.setItem('cirurgias_agendadas', JSON.stringify(cirurgias));
            }

            this.mostrarToast('Cirurgia excluída!');
            this.carregarCirurgias();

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

// Função global para fechar modal
function fecharModalCirurgia() {
    if (window.cirurgiasManager) {
        window.cirurgiasManager.fecharModal();
    }
}

// Inicialização
window.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('cirurgiaForm')) {
        window.cirurgiasManager = new CirurgiasDiaManager();
    }
});
