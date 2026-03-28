/**
 * ============================================================
 * MAPA-CIRURGICO.JS - Gerenciamento do Mapa Cirúrgico
 * ============================================================
 * 
 * Este módulo gerencia todas as operações do Mapa Cirúrgico:
 * - CRUD de cirurgias agendadas
 * - Visualização em grade de horários/salas
 * - Visualização em lista/tabela
 * - Filtros e busca
 * - Geração de relatórios
 * 
 * Integração:
 * - Supabase para persistência de dados
 * - localStorage como fallback offline
 */

/**
 * Classe MapaCirurgicoManager - Gerencia o mapa cirúrgico
 * @class
 */
class MapaCirurgicoManager {
    /**
     * Construtor - Inicializa propriedades e configurações
     */
    constructor() {
        // Cliente Supabase
        this.supabase = window.supabaseClient;
        
        // Data atual para filtro padrão
        this.dataAtual = new Date().toISOString().split('T')[0];
        
        // Cache de cirurgias carregadas
        this.cirurgias = [];
        
        // Horários de funcionamento (6h às 22h)
        this.horarios = [
            '06:00', '07:00', '08:00', '09:00', '10:00', '11:00',
            '12:00', '13:00', '14:00', '15:00', '16:00', '17:00',
            '18:00', '19:00', '20:00', '21:00', '22:00'
        ];
        
        // Referências DOM
        this.modal = document.getElementById('modalCirurgia');
        this.modalVisualizar = document.getElementById('modalVisualizar');
        this.form = document.getElementById('cirurgiaForm');
        this.toast = document.getElementById('toast');
        this.toastMessage = document.getElementById('toastMessage');
        
        // Inicializa
        this.init();
    }

    /**
     * Inicialização - Configura event listeners e carrega dados
     */
    init() {
        // Define data atual nos filtros
        document.getElementById('filtroData').value = this.dataAtual;
        document.getElementById('dataCirurgia').value = this.dataAtual;
        
        // Event listeners
        this.configurarEventListeners();
        
        // Carrega dados iniciais
        this.carregarCirurgias();
        this.renderizarMapa();
    }

    /**
     * Carrega hospitais cadastrados no dropdown do formulário
     */
    async carregarHospitaisDropdown() {
        const select = document.getElementById('hospital');
        const valorAtual = select.value;
        
        try {
            const { data, error } = await this.supabase
                .from('hospitais')
                .select('*')
                .order('nome');

            let hospitais = [];
            if (error && error.code === '42P01') {
                hospitais = JSON.parse(localStorage.getItem('hospitais') || '[]');
            } else {
                hospitais = data || [];
            }

            // Mantém a primeira opção vazia e a última opção "Novo Hospital"
            select.innerHTML = '<option value="">Selecione o hospital...</option>';
            
            hospitais.forEach(hospital => {
                const option = document.createElement('option');
                option.value = hospital.nome;
                option.textContent = hospital.nome;
                select.appendChild(option);
            });
            
            // Adiciona opção para cadastrar novo
            const optionNovo = document.createElement('option');
            optionNovo.value = '__novo__';
            optionNovo.textContent = '+ Cadastrar Novo Hospital...';
            optionNovo.style.fontWeight = 'bold';
            optionNovo.style.color = '#215E61';
            select.appendChild(optionNovo);
            
            // Restaura valor se existir
            if (valorAtual && valorAtual !== '__novo__') {
                select.value = valorAtual;
            }

        } catch (error) {
            console.error('Erro ao carregar hospitais:', error);
            // Fallback: mantém como campo de texto ou usa localStorage
            const hospitais = JSON.parse(localStorage.getItem('hospitais') || '[]');
            select.innerHTML = '<option value="">Selecione o hospital...</option>';
            hospitais.forEach(hospital => {
                const option = document.createElement('option');
                option.value = hospital.nome;
                option.textContent = hospital.nome;
                select.appendChild(option);
            });
            const optionNovo = document.createElement('option');
            optionNovo.value = '__novo__';
            optionNovo.textContent = '+ Cadastrar Novo Hospital...';
            select.appendChild(optionNovo);
        }
    }

    /**
     * Configura todos os event listeners
     */
    configurarEventListeners() {
        // Botão nova cirurgia
        document.getElementById('btnNovaCirurgia').addEventListener('click', () => {
            this.abrirModal();
        });

        // Formulário
        this.form.addEventListener('submit', (e) => this.salvarCirurgia(e));

        // Dropdown de hospital - detectar seleção de "Novo Hospital"
        document.getElementById('hospital').addEventListener('change', (e) => {
            if (e.target.value === '__novo__') {
                // Abre cadastro de hospital em nova aba
                window.open('cadastro-hospitais.html', '_blank');
                // Reseta o select
                e.target.value = '';
            }
        });

        // Botões do modal
        document.getElementById('btnCancelarModal').addEventListener('click', () => {
            this.fecharModal();
        });

        document.getElementById('btnFecharModal').addEventListener('click', () => {
            this.fecharModal();
        });

        // Modal visualizar
        document.getElementById('btnFecharVisualizar').addEventListener('click', () => {
            this.fecharModalVisualizar();
        });

        document.getElementById('btnFecharDetalhes').addEventListener('click', () => {
            this.fecharModalVisualizar();
        });

        document.getElementById('btnEditarDetalhes').addEventListener('click', () => {
            const id = this.modalVisualizar.dataset.cirurgiaId;
            this.fecharModalVisualizar();
            this.editarCirurgia(id);
        });

        // Fechar modal ao clicar fora
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.fecharModal();
        });

        this.modalVisualizar.addEventListener('click', (e) => {
            if (e.target === this.modalVisualizar) this.fecharModalVisualizar();
        });

        // Filtros
        document.getElementById('filtroData').addEventListener('change', () => {
            this.carregarCirurgias();
        });

        document.getElementById('filtroHospital').addEventListener('change', () => {
            this.carregarCirurgias();
        });

        document.getElementById('filtroStatus').addEventListener('change', () => {
            this.carregarCirurgias();
        });

        document.getElementById('filtroCirurgiao').addEventListener('change', () => {
            this.carregarCirurgias();
        });

        document.getElementById('btnLimparFiltros').addEventListener('click', () => {
            this.limparFiltros();
        });

        // Toggle visualização
        document.getElementById('btnVerCalendario').addEventListener('click', () => {
            this.mostrarCalendario();
        });

        document.getElementById('btnVerLista').addEventListener('click', () => {
            this.mostrarLista();
        });

        // Atalhos de teclado
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.fecharModal();
                this.fecharModalVisualizar();
            }
        });
    }

    /**
     * Abre modal para nova cirurgia ou edição
     * @param {Object|null} cirurgia - Dados da cirurgia para edição (null para nova)
     */
    abrirModal(cirurgia = null) {
        const modalTitle = document.getElementById('modalTitle');
        
        // Carrega hospitais no dropdown
        this.carregarHospitaisDropdown();
        
        if (cirurgia) {
            modalTitle.innerHTML = '<i class="fas fa-edit"></i> Editar Cirurgia';
            this.preencherFormulario(cirurgia);
        } else {
            modalTitle.innerHTML = '<i class="fas fa-plus-circle"></i> Nova Cirurgia';
            this.form.reset();
            document.getElementById('cirurgiaId').value = '';
            document.getElementById('dataCirurgia').value = document.getElementById('filtroData').value;
        }

        this.modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    /**
     * Fecha modal de cadastro/edição
     */
    fecharModal() {
        this.modal.classList.remove('show');
        document.body.style.overflow = '';
        this.form.reset();
    }

    /**
     * Abre modal de visualização de detalhes
     * @param {Object} cirurgia - Dados da cirurgia
     */
    abrirModalVisualizar(cirurgia) {
        const container = document.getElementById('detalhesCirurgia');
        this.modalVisualizar.dataset.cirurgiaId = cirurgia.id;

        const statusLabels = {
            agendada: 'Agendada',
            confirmada: 'Confirmada',
            em_andamento: 'Em Andamento',
            concluida: 'Concluída',
            cancelada: 'Cancelada',
            suspensa: 'Suspensa'
        };

        const prioridadeLabels = {
            normal: 'Normal',
            urgente: 'Urgente',
            eletiva: 'Eletiva'
        };

        container.innerHTML = `
            <div class="detalhes-grid">
                <div class="detalhe-item">
                    <span class="detalhe-label">Paciente</span>
                    <span class="detalhe-value">${cirurgia.paciente_nome || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Prontuário</span>
                    <span class="detalhe-value">${cirurgia.prontuario || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Data de Nascimento</span>
                    <span class="detalhe-value">${this.formatarData(cirurgia.data_nascimento) || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Sexo</span>
                    <span class="detalhe-value">${cirurgia.sexo === 'M' ? 'Masculino' : cirurgia.sexo === 'F' ? 'Feminino' : '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Convênio</span>
                    <span class="detalhe-value">${cirurgia.convenio || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Status</span>
                    <span class="detalhe-value">${statusLabels[cirurgia.status] || cirurgia.status}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Data da Cirurgia</span>
                    <span class="detalhe-value">${this.formatarData(cirurgia.data_cirurgia)}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Horário</span>
                    <span class="detalhe-value">${cirurgia.hora_inicio || '-'} ${cirurgia.hora_fim ? 'às ' + cirurgia.hora_fim : ''}</span>
                </div>
                <div class="detalhe-item full-width">
                    <span class="detalhe-label">Hospital</span>
                    <span class="detalhe-value" style="font-weight: 600; color: #215E61;">${cirurgia.hospital || '-'}</span>
                </div>
                ${cirurgia.sala ? `
                <div class="detalhe-item">
                    <span class="detalhe-label">Sala/Local</span>
                    <span class="detalhe-value">${cirurgia.sala}</span>
                </div>
                ` : ''}
                <div class="detalhe-item">
                    <span class="detalhe-label">Prioridade</span>
                    <span class="detalhe-value">${prioridadeLabels[cirurgia.prioridade] || 'Normal'}</span>
                </div>
                <div class="detalhe-item full-width">
                    <span class="detalhe-label">Procedimento</span>
                    <span class="detalhe-value">${cirurgia.procedimento || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Cirurgião Principal</span>
                    <span class="detalhe-value">${cirurgia.cirurgiao_principal || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Cirurgião Auxiliar</span>
                    <span class="detalhe-value">${cirurgia.cirurgiao_auxiliar || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Anestesista</span>
                    <span class="detalhe-value">${cirurgia.anestesista || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Tipo de Anestesia</span>
                    <span class="detalhe-value">${cirurgia.tipo_anestesia || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Instrumentador</span>
                    <span class="detalhe-value">${cirurgia.instrumentador || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Circulante</span>
                    <span class="detalhe-value">${cirurgia.circulante || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Posição</span>
                    <span class="detalhe-value">${cirurgia.posicao || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Porte</span>
                    <span class="detalhe-value">${cirurgia.porte || '-'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Lateralidade</span>
                    <span class="detalhe-value">${cirurgia.lateralidade || 'Não se aplica'}</span>
                </div>
                <div class="detalhe-item">
                    <span class="detalhe-label">Origem</span>
                    <span class="detalhe-value">${cirurgia.origem || '-'}</span>
                </div>
                <div class="detalhe-item full-width">
                    <span class="detalhe-label">Observações</span>
                    <span class="detalhe-value">${cirurgia.observacoes || '-'}</span>
                </div>
                <div class="detalhe-item full-width">
                    <span class="detalhe-label">Material/Implante Especial</span>
                    <span class="detalhe-value">${cirurgia.material_especial || '-'}</span>
                </div>
            </div>
        `;

        this.modalVisualizar.classList.add('show');
    }

    /**
     * Fecha modal de visualização
     */
    fecharModalVisualizar() {
        this.modalVisualizar.classList.remove('show');
        delete this.modalVisualizar.dataset.cirurgiaId;
    }

    /**
     * Preenche formulário com dados da cirurgia para edição
     * @param {Object} cirurgia - Dados da cirurgia
     */
    preencherFormulario(cirurgia) {
        document.getElementById('cirurgiaId').value = cirurgia.id;
        document.getElementById('pacienteNome').value = cirurgia.paciente_nome || '';
        document.getElementById('prontuario').value = cirurgia.prontuario || '';
        document.getElementById('dataNascimento').value = cirurgia.data_nascimento || '';
        document.getElementById('sexo').value = cirurgia.sexo || '';
        document.getElementById('convenio').value = cirurgia.convenio || '';
        document.getElementById('dataCirurgia').value = cirurgia.data_cirurgia || '';
        document.getElementById('horaInicio').value = cirurgia.hora_inicio || '';
        document.getElementById('horaFim').value = cirurgia.hora_fim || '';
        document.getElementById('hospital').value = cirurgia.hospital || '';
        document.getElementById('sala').value = cirurgia.sala || '';
        document.getElementById('procedimento').value = cirurgia.procedimento || '';
        document.getElementById('cirurgiaoPrincipal').value = cirurgia.cirurgiao_principal || '';
        document.getElementById('cirurgiaoAuxiliar').value = cirurgia.cirurgiao_auxiliar || '';
        document.getElementById('anestesista').value = cirurgia.anestesista || '';
        document.getElementById('tipoAnestesia').value = cirurgia.tipo_anestesia || '';
        document.getElementById('instrumentador').value = cirurgia.instrumentador || '';
        document.getElementById('circulante').value = cirurgia.circulante || '';
        document.getElementById('posicao').value = cirurgia.posicao || '';
        document.getElementById('porte').value = cirurgia.porte || '';
        document.getElementById('lateralidade').value = cirurgia.lateralidade || '';
        document.getElementById('observacoes').value = cirurgia.observacoes || '';
        document.getElementById('materialEspecial').value = cirurgia.material_especial || '';
        document.getElementById('status').value = cirurgia.status || 'agendada';
        document.getElementById('prioridade').value = cirurgia.prioridade || 'normal';
        document.getElementById('origem').value = cirurgia.origem || '';
    }

    /**
     * Salva ou atualiza cirurgia
     * @param {Event} e - Evento de submit
     */
    async salvarCirurgia(e) {
        e.preventDefault();

        const btnSalvar = document.getElementById('btnSalvarCirurgia');
        btnSalvar.disabled = true;
        btnSalvar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';

        try {
            // Obtém usuário atual
            const { data: { user } } = await this.supabase.auth.getUser();

            // Coleta dados do formulário
            const formData = new FormData(this.form);
            const id = formData.get('cirurgiaId');

            const dados = {
                user_id: user ? user.id : null,
                paciente_nome: formData.get('pacienteNome'),
                prontuario: formData.get('prontuario'),
                data_nascimento: formData.get('dataNascimento') || null,
                sexo: formData.get('sexo') || null,
                convenio: formData.get('convenio') || null,
                data_cirurgia: formData.get('dataCirurgia'),
                hora_inicio: formData.get('horaInicio'),
                hora_fim: formData.get('horaFim') || null,
                hospital: formData.get('hospital'),
                sala: formData.get('sala') || null,
                procedimento: formData.get('procedimento'),
                cirurgiao_principal: formData.get('cirurgiaoPrincipal'),
                cirurgiao_auxiliar: formData.get('cirurgiaoAuxiliar') || null,
                anestesista: formData.get('anestesista') || null,
                tipo_anestesia: formData.get('tipoAnestesia') || null,
                instrumentador: formData.get('instrumentador') || null,
                circulante: formData.get('circulante') || null,
                posicao: formData.get('posicao') || null,
                porte: formData.get('porte') || null,
                lateralidade: formData.get('lateralidade') || null,
                observacoes: formData.get('observacoes') || null,
                material_especial: formData.get('materialEspecial') || null,
                status: formData.get('status'),
                prioridade: formData.get('prioridade'),
                origem: formData.get('origem') || null,
                updated_at: new Date().toISOString()
            };

            let resultado;

            if (id) {
                // Atualiza existente
                resultado = await this.supabase
                    .from('cirurgias_agendadas')
                    .update(dados)
                    .eq('id', id)
                    .select();
            } else {
                // Insere nova
                dados.created_at = new Date().toISOString();
                resultado = await this.supabase
                    .from('cirurgias_agendadas')
                    .insert([dados])
                    .select();
            }

            if (resultado.error) {
                if (resultado.error.code === '42P01') {
                    // Fallback localStorage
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

    /**
     * Fallback para localStorage quando Supabase indisponível
     * @param {Object} dados - Dados da cirurgia
     * @param {string|null} id - ID para atualização (null para novo)
     */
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

    /**
     * Carrega cirurgias do Supabase ou localStorage
     */
    async carregarCirurgias() {
        const dataFiltro = document.getElementById('filtroData').value;
        const hospitalFiltro = document.getElementById('filtroHospital').value;
        const statusFiltro = document.getElementById('filtroStatus').value;
        const papelFiltro = document.getElementById('filtroCirurgiao').value;
        
        // Obtém nome do usuário logado para filtrar "minhas cirurgias"
        const { data: { user } } = await this.supabase.auth.getUser();
        const nomeUsuario = user?.user_metadata?.nome || user?.email?.split('@')[0] || '';

        try {
            let query = this.supabase
                .from('cirurgias_agendadas')
                .select('*');

            // Aplica filtros
            if (dataFiltro) {
                query = query.eq('data_cirurgia', dataFiltro);
            }

            if (hospitalFiltro) {
                query = query.ilike('hospital', `%${hospitalFiltro}%`);
            }

            if (statusFiltro) {
                query = query.eq('status', statusFiltro);
            }

            const { data, error } = await query.order('hora_inicio');

            if (error && error.code === '42P01') {
                // Usa localStorage
                this.cirurgias = JSON.parse(localStorage.getItem('cirurgias_agendadas') || '[]');
            } else {
                this.cirurgias = data || [];
            }

            // Filtra por "meu papel" (client-side)
            if (papelFiltro && nomeUsuario) {
                this.cirurgias = this.cirurgias.filter(c => {
                    const nomeLower = nomeUsuario.toLowerCase();
                    switch(papelFiltro) {
                        case 'cirurgiao':
                            return c.cirurgiao_principal?.toLowerCase().includes(nomeLower);
                        case 'auxiliar':
                            return c.cirurgiao_auxiliar?.toLowerCase().includes(nomeLower);
                        case 'anestesista':
                            return c.anestesista?.toLowerCase().includes(nomeLower);
                        case 'instrumentador':
                            return c.instrumentador?.toLowerCase().includes(nomeLower);
                        default:
                            return true;
                    }
                });
            }

            // Atualiza lista de hospitais no filtro
            this.atualizarFiltroHospitais();

            this.renderizarTabela();

        } catch (error) {
            console.error('Erro ao carregar:', error);
            this.cirurgias = JSON.parse(localStorage.getItem('cirurgias_agendadas') || '[]');
            this.renderizarTabela();
        }
    }

    atualizarFiltroHospitais() {
        const select = document.getElementById('filtroHospital');
        const hospitais = [...new Set(this.cirurgias.map(c => c.hospital).filter(h => h))].sort();
        
        const valorAtual = select.value;
        select.innerHTML = '<option value="">Todos os hospitais</option>';
        
        hospitais.forEach(hospital => {
            const option = document.createElement('option');
            option.value = hospital;
            option.textContent = hospital;
            select.appendChild(option);
        });
        
        select.value = valorAtual;
    }

    /**
     * Renderiza o mapa com grade de horários e salas
     */
    renderizarMapa() {
        const container = document.getElementById('mapaGrid');
        container.innerHTML = '';

        this.horarios.forEach(hora => {
            const row = document.createElement('div');
            row.className = 'mapa-row';

            // Célula do horário
            const horaCell = document.createElement('div');
            horaCell.className = 'hora-cell';
            horaCell.textContent = hora;
            row.appendChild(horaCell);

            // Células das salas
            for (let sala = 1; sala <= 5; sala++) {
                const salaCell = document.createElement('div');
                salaCell.className = 'sala-cell';
                salaCell.dataset.hora = hora;
                salaCell.dataset.sala = sala;

                // Busca cirurgias neste horário/sala
                const cirurgiasAqui = this.cirurgias.filter(c => {
                    const horaCirurgia = c.hora_inicio ? c.hora_inicio.substring(0, 5) : '';
                    return parseInt(c.sala) === sala && horaCirurgia === hora;
                });

                cirurgiasAqui.forEach(cirurgia => {
                    const card = this.criarCardCirurgia(cirurgia);
                    salaCell.appendChild(card);
                });

                // Permite clicar para agendar
                salaCell.addEventListener('click', () => {
                    if (cirurgiasAqui.length === 0) {
                        this.abrirModal();
                        document.getElementById('sala').value = sala;
                        document.getElementById('horaInicio').value = hora;
                    }
                });

                row.appendChild(salaCell);
            }

            container.appendChild(row);
        });
    }

    /**
     * Cria elemento card para cirurgia no mapa
     * @param {Object} cirurgia - Dados da cirurgia
     * @returns {HTMLElement} Card da cirurgia
     */
    criarCardCirurgia(cirurgia) {
        const card = document.createElement('div');
        card.className = `cirurgia-card ${cirurgia.prioridade} ${cirurgia.status}`;
        
        const statusLabels = {
            agendada: 'AG',
            confirmada: 'CF',
            em_andamento: 'EA',
            concluida: 'OK',
            cancelada: 'CA',
            suspensa: 'SU'
        };

        card.innerHTML = `
            <div class="cirurgia-card-header">
                <span class="cirurgia-hora">${cirurgia.hora_inicio ? cirurgia.hora_inicio.substring(0, 5) : ''}</span>
                <span class="cirurgia-status-badge">${statusLabels[cirurgia.status] || 'AG'}</span>
            </div>
            <div class="cirurgia-paciente">${cirurgia.paciente_nome}</div>
            <div class="cirurgia-procedimento">${cirurgia.procedimento}</div>
            <div class="cirurgia-cirurgiao">${cirurgia.cirurgiao_principal}</div>
            ${cirurgia.prioridade === 'urgente' ? '<div class="cirurgia-prioridade urgente"></div>' : ''}
        `;

        card.addEventListener('click', (e) => {
            e.stopPropagation();
            this.abrirModalVisualizar(cirurgia);
        });

        return card;
    }

    /**
     * Renderiza tabela de cirurgias
     */
    async renderizarTabela() {
        const tbody = document.getElementById('cirurgiasTableBody');
        tbody.innerHTML = '';

        // Obtém nome do usuário logado para identificar "meu papel"
        const { data: { user } } = await this.supabase.auth.getUser();
        const nomeUsuario = user?.user_metadata?.nome || user?.email?.split('@')[0] || '';

        if (this.cirurgias.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center">
                        <p class="empty-message">Nenhuma cirurgia agendada para esta data.</p>
                    </td>
                </tr>
            `;
            return;
        }

        this.cirurgias.forEach(cirurgia => {
            const row = document.createElement('tr');
            
            const statusClass = cirurgia.status.replace('_', '-');
            
            // Identifica o papel do usuário nesta cirurgia
            const meuPapel = this.identificarMeuPapel(cirurgia, nomeUsuario);
            
            row.innerHTML = `
                <td><strong>${cirurgia.hora_inicio ? cirurgia.hora_inicio.substring(0, 5) : '-'}</strong></td>
                <td><span class="hospital-badge">${cirurgia.hospital || '-'}</span></td>
                <td>${cirurgia.paciente_nome}</td>
                <td>${this.truncarTexto(cirurgia.procedimento, 30)}</td>
                <td><span class="papel-badge ${meuPapel.tipo}">${meuPapel.label}</span></td>
                <td><span class="status-badge ${cirurgia.status}">${this.formatarStatus(cirurgia.status)}</span></td>
                <td class="acoes-cell">
                    <button class="btn-icon view" onclick="window.mapaManager.visualizarCirurgia('${cirurgia.id}')" title="Visualizar">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn-icon edit" onclick="window.mapaManager.editarCirurgia('${cirurgia.id}')" title="Editar">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon delete" onclick="window.mapaManager.excluirCirurgia('${cirurgia.id}')" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            `;
            
            tbody.appendChild(row);
        });
    }

    identificarMeuPapel(cirurgia, nomeUsuario) {
        if (!nomeUsuario) return { tipo: 'nao-identificado', label: '-' };
        
        const nomeLower = nomeUsuario.toLowerCase();
        
        if (cirurgia.cirurgiao_principal?.toLowerCase().includes(nomeLower)) {
            return { tipo: 'cirurgiao', label: 'Cirurgião Principal' };
        }
        if (cirurgia.cirurgiao_auxiliar?.toLowerCase().includes(nomeLower)) {
            return { tipo: 'auxiliar', label: 'Auxiliar' };
        }
        if (cirurgia.anestesista?.toLowerCase().includes(nomeLower)) {
            return { tipo: 'anestesista', label: 'Anestesista' };
        }
        if (cirurgia.instrumentador?.toLowerCase().includes(nomeLower)) {
            return { tipo: 'instrumentador', label: 'Instrumentador' };
        }
        if (cirurgia.circulante?.toLowerCase().includes(nomeLower)) {
            return { tipo: 'circulante', label: 'Circulante' };
        }
        
        return { tipo: 'outro', label: 'Outro' };
    }

    truncarTexto(texto, limite) {
        if (!texto) return '-';
        return texto.length > limite ? texto.substring(0, limite) + '...' : texto;
    }

    /**
     * Formata status para exibição
     * @param {string} status - Status da cirurgia
     * @returns {string} Status formatado
     */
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

    /**
     * Formata data para exibição
     * @param {string} data - Data em formato ISO
     * @returns {string} Data formatada
     */
    formatarData(data) {
        if (!data) return '-';
        return new Date(data).toLocaleDateString('pt-BR');
    }

    /**
     * Visualiza cirurgia pelo ID
     * @param {string} id - ID da cirurgia
     */
    visualizarCirurgia(id) {
        const cirurgia = this.cirurgias.find(c => c.id === id);
        if (cirurgia) {
            this.abrirModalVisualizar(cirurgia);
        }
    }

    /**
     * Edita cirurgia pelo ID
     * @param {string} id - ID da cirurgia
     */
    editarCirurgia(id) {
        const cirurgia = this.cirurgias.find(c => c.id === id);
        if (cirurgia) {
            this.abrirModal(cirurgia);
        }
    }

    /**
     * Exclui cirurgia pelo ID
     * @param {string} id - ID da cirurgia
     */
    async excluirCirurgia(id) {
        if (!confirm('Deseja realmente excluir esta cirurgia?')) return;

        try {
            const { error } = await this.supabase
                .from('cirurgias_agendadas')
                .delete()
                .eq('id', id);

            if (error) {
                // Fallback localStorage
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

    /**
     * Limpa todos os filtros
     */
    limparFiltros() {
        document.getElementById('filtroData').value = this.dataAtual;
        document.getElementById('filtroHospital').value = '';
        document.getElementById('filtroStatus').value = '';
        document.getElementById('filtroCirurgiao').value = '';
        this.carregarCirurgias();
    }

    /**
     * Mostra visualização em calendário (mapa)
     */
    mostrarCalendario() {
        document.querySelector('.mapa-container').style.display = 'block';
        document.getElementById('cirurgiasTable').style.display = 'none';
        document.getElementById('btnVerCalendario').classList.add('active');
        document.getElementById('btnVerLista').classList.remove('active');
    }

    /**
     * Mostra visualização em lista (tabela)
     */
    mostrarLista() {
        document.querySelector('.mapa-container').style.display = 'none';
        document.getElementById('cirurgiasTable').style.display = 'table';
        document.getElementById('btnVerCalendario').classList.remove('active');
        document.getElementById('btnVerLista').classList.add('active');
    }

    /**
     * Exibe toast notification
     * @param {string} mensagem - Mensagem a exibir
     */
    mostrarToast(mensagem) {
        this.toastMessage.textContent = mensagem;
        this.toast.classList.add('show');

        setTimeout(() => {
            this.toast.classList.remove('show');
        }, 3000);
    }
}

// ============================================================
// INICIALIZAÇÃO GLOBAL
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('mapaGrid')) {
        window.mapaManager = new MapaCirurgicoManager();
    }
});
