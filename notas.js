/**
 * ============================================================
 * NOTAS.JS - Gerenciamento de Notas Cirúrgicas
 * ============================================================
 * 
 * Este módulo gerencia todo o ciclo de vida das notas cirúrgicas:
 * - Cadastro de novas notas
 * - Listagem de notas cadastradas
 * - Geração de PDFs
 * - Exclusão de notas
 * 
 * Funcionalidades:
 * - Integração com Supabase (banco de dados)
 * - Fallback para localStorage quando offline
 * - Geração de PDFs com jsPDF
 * - Interface responsiva com toast notifications
 */

/**
 * Classe NotasManager - Gerencia operações CRUD de notas cirúrgicas
 * @class
 * 
 * Esta classe encapsula todas as operações relacionadas às notas cirúrgicas,
 * fornecendo métodos para salvar, carregar, visualizar e excluir notas.
 * Implementa uma estratégia de fallback: tenta salvar no Supabase primeiro,
 * e em caso de falha (ex: tabela não existe), salva no localStorage.
 */
class NotasManager {
    /**
     * Construtor da classe NotasManager
     * Inicializa referências aos elementos DOM e configura event listeners
     */
    constructor() {
        // Cliente Supabase para operações no banco de dados
        this.supabase = window.supabaseClient;
        
        // Referências aos elementos do formulário
        this.form = document.getElementById('notaForm');
        this.btnSalvar = document.getElementById('btnSalvar');
        
        // Referências ao sistema de notificações (toast)
        this.toast = document.getElementById('toast');
        this.toastMessage = document.getElementById('toastMessage');
        
        // Inicializa os event listeners e carrega dados
        this.init();
    }

    /**
     * Método de inicialização
     * Configura event listeners e carrega notas existentes
     */
    init() {
        // Evento de submit do formulário - intercepta o envio padrão
        if (this.form) {
            this.form.addEventListener('submit', (e) => this.salvarNota(e));
        }
        
        // Carregar notas ao iniciar a página
        this.carregarNotas();
    }

    /**
     * Salva uma nova nota cirúrgica
     * 
     * @param {Event} e - Evento de submit do formulário
     * 
     * Fluxo de operação:
     * 1. Previne o comportamento padrão do formulário
     * 2. Obtém o usuário atual do Supabase Auth
     * 3. Coleta dados do formulário em um objeto estruturado
     * 4. Tenta salvar no Supabase
     * 5. Se falhar (ex: tabela não existe), faz fallback para localStorage
     * 6. Exibe feedback ao usuário via toast notification
     * 7. Recarrega a lista de notas
     */
    async salvarNota(e) {
        // Previne o envio padrão do formulário (evita recarregar a página)
        e.preventDefault();
        
        // Estado de loading: desabilita botão e mostra spinner
        this.btnSalvar.disabled = true;
        this.btnSalvar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';
        
        try {
            // Obtém o usuário atualmente autenticado
            const { data: { user } } = await this.supabase.auth.getUser();
            
            // Extrai dados do formulário usando FormData
            const formData = new FormData(this.form);
            
            // Monta objeto com dados da nota cirúrgica
            // Todos os campos do formulário são mapeados para suas respectivas colunas
            const dados = {
                user_id: user ? user.id : null,  // ID do usuário para RLS
                paciente_nome: formData.get('pacienteNome'),      // Nome completo do paciente
                prontuario: formData.get('prontuario'),           // Número do prontuário
                data_nascimento: formData.get('dataNascimento') || null,  // Data de nascimento (opcional)
                sexo: formData.get('sexo') || null,              // Sexo: M ou F (opcional)
                data_cirurgia: formData.get('dataCirurgia'),      // Data do procedimento
                hora_inicio: formData.get('horaInicio') || null, // Hora de início (opcional)
                hora_fim: formData.get('horaFim') || null,        // Hora de término (opcional)
                cirurgiao: formData.get('cirurgiao'),             // Nome do cirurgião principal
                auxiliar: formData.get('auxiliar') || null,      // Nome do auxiliar (opcional)
                procedimento: formData.get('procedimento'),       // Descrição do procedimento
                diagnostico: formData.get('diagnostico'),        // Diagnóstico pré-operatório
                descricao_cirurgia: formData.get('descricaoCirurgia'),  // Descrição detalhada
                complicacoes: formData.get('complicacoes') || null,     // Intercorrências (opcional)
                pos_operatorio: formData.get('posOperatorio'),   // Conduta pós-operatória
                anestesista: formData.get('anestesista') || null, // Nome do anestesista (opcional)
                tipo_anestesia: formData.get('tipoAnestesia') || null,  // Tipo: geral/local/regional/sedação
                instrumentador: formData.get('instrumentador') || null, // Nome do instrumentador
                circulante: formData.get('circulante') || null,    // Nome do circulante
                valor_nota: formData.get('valorNota') || null,    // Valor da nota
                created_at: new Date().toISOString()             // Timestamp de criação
            };
            
            // Tenta inserir no Supabase
            const { data, error } = await this.supabase
                .from('notas_cirurgicas')    // Nome da tabela no banco
                .insert([dados])             // Dados a inserir
                .select();                   // Retorna os dados inseridos
            
            if (error) {
                // Código 42P01 = tabela não existe (PostgreSQL error code)
                if (error.code === '42P01') {
                    // Fallback: salva no localStorage para não perder dados
                    this.salvarLocalStorage(dados);
                } else {
                    throw error;
                }
            } else {
                // Sucesso: mostra mensagem, limpa formulário e recarrega lista
                this.mostrarToast('Nota salva com sucesso!');
                this.form.reset();
                this.carregarNotas();
            }
            
        } catch (error) {
            // Log do erro para debugging
            console.error('Erro ao salvar:', error);
            
            // Fallback de emergência: salva apenas dados essenciais no localStorage
            const formData = new FormData(this.form);
            const dados = {
                paciente_nome: formData.get('pacienteNome'),
                prontuario: formData.get('prontuario'),
                data_cirurgia: formData.get('dataCirurgia'),
                cirurgiao: formData.get('cirurgiao'),
                procedimento: formData.get('procedimento'),
                created_at: new Date().toISOString()
            };
            this.salvarLocalStorage(dados);
        } finally {
            // Restaura estado do botão independentemente do resultado
            this.btnSalvar.disabled = false;
            this.btnSalvar.innerHTML = '<i class="fas fa-save"></i> Salvar Nota';
        }
    }

    salvarLocalStorage(dados) {
        let notas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');
        dados.id = Date.now(); // ID temporário
        notas.unshift(dados);
        localStorage.setItem('notas_cirurgicas', JSON.stringify(notas));
        this.mostrarToast('Nota salva localmente!');
        this.form.reset();
        this.carregarNotas();
    }

    async carregarNotas() {
        const listaNotas = document.getElementById('listaNotas');
        
        try {
            // Tentar buscar do Supabase
            const { data, error } = await this.supabase
                .from('notas_cirurgicas')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(10);
            
            if (error && error.code === '42P01') {
                // Tabela não existe, usa localStorage
                const notas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');
                this.renderizarNotas(notas);
            } else if (data) {
                this.renderizarNotas(data);
            }
        } catch (error) {
            console.error('Erro ao carregar:', error);
            const notas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');
            this.renderizarNotas(notas);
        }
    }

    renderizarNotas(notas) {
        const listaNotas = document.getElementById('listaNotas');
        
        if (notas.length === 0) {
            listaNotas.innerHTML = '<p class="empty-message">Nenhuma nota cadastrada ainda.</p>';
            return;
        }
        
        listaNotas.innerHTML = notas.map(nota => `
            <div class="nota-item">
                <div class="nota-info">
                    <h4>${nota.paciente_nome}</h4>
                    <p>Prontuário: ${nota.prontuario} | Cirurgia: ${this.formatarData(nota.data_cirurgia)} | Dr(a). ${nota.cirurgiao}</p>
                </div>
                <div class="nota-actions">
                    <button class="btn-icon view" onclick="verNota('${nota.id}')" title="Visualizar">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn-icon pdf" onclick="gerarPDF('${nota.id}')" title="Gerar PDF">
                        <i class="fas fa-file-pdf"></i>
                    </button>
                    <button class="btn-icon delete" onclick="excluirNota('${nota.id}')" title="Excluir">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }

    formatarData(data) {
        if (!data) return '-';
        return new Date(data).toLocaleDateString('pt-BR');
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
function limparFormulario() {
    document.getElementById('notaForm').reset();
}

function carregarNotas() {
    window.notasManager.carregarNotas();
}

/**
 * Busca e exibe nota cirúrgica no modal de visualização
 * @param {string} id - ID da nota a visualizar
 */
async function verNota(id) {
    try {
        // Buscar nota do Supabase ou localStorage
        let nota = null;
        
        // Tentar Supabase primeiro
        const { data, error } = await window.supabaseClient
            .from('notas_cirurgicas')
            .select('*')
            .eq('id', id)
            .single();
        
        if (data) {
            nota = data;
        } else {
            // Fallback para localStorage
            const notas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');
            nota = notas.find(n => n.id == id);
        }
        
        if (!nota) {
            alert('Nota não encontrada');
            return;
        }

        // Guarda referência para uso no PDF
        window.notaAtual = nota;
        
        // Preenche o modal com os dados
        const container = document.getElementById('detalhesNota');
        container.innerHTML = `
            <div class="detalhes-nota">
                <!-- Dados do Paciente -->
                <div class="detalhe-secao">
                    <h4><i class="fas fa-user-injured"></i> Dados do Paciente</h4>
                    <div class="detalhe-grid">
                        <div class="detalhe-item">
                            <span class="detalhe-label">Nome do Paciente</span>
                            <span class="detalhe-value">${nota.paciente_nome || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Prontuário</span>
                            <span class="detalhe-value">${nota.prontuario || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Data de Nascimento</span>
                            <span class="detalhe-value">${formatarDataModal(nota.data_nascimento)}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Sexo</span>
                            <span class="detalhe-value">${nota.sexo === 'M' ? 'Masculino' : nota.sexo === 'F' ? 'Feminino' : '-'}</span>
                        </div>
                    </div>
                </div>

                <!-- Dados do Procedimento -->
                <div class="detalhe-secao">
                    <h4><i class="fas fa-procedures"></i> Dados do Procedimento</h4>
                    <div class="detalhe-grid">
                        <div class="detalhe-item">
                            <span class="detalhe-label">Data da Cirurgia</span>
                            <span class="detalhe-value">${formatarDataModal(nota.data_cirurgia)}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Hora de Início</span>
                            <span class="detalhe-value">${nota.hora_inicio || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Hora de Término</span>
                            <span class="detalhe-value">${nota.hora_fim || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Cirurgião Principal</span>
                            <span class="detalhe-value">${nota.cirurgiao || '-'}</span>
                        </div>
                        ${nota.valor_nota ? `
                        <div class="detalhe-item">
                            <span class="detalhe-label">Valor da Nota</span>
                            <span class="detalhe-value" style="color: #059669; font-weight: 700;">R$ ${parseFloat(nota.valor_nota).toFixed(2).replace('.', ',')}</span>
                        </div>
                        ` : ''}
                        ${nota.auxiliar ? `
                        <div class="detalhe-item">
                            <span class="detalhe-label">Cirurgião Auxiliar</span>
                            <span class="detalhe-value">${nota.auxiliar}</span>
                        </div>
                        ` : ''}
                    </div>
                </div>

                <!-- Procedimento Realizado -->
                <div class="detalhe-secao">
                    <h4><i class="fas fa-clipboard-list"></i> Procedimento Realizado</h4>
                    <div class="detalhe-item full-width">
                        <div class="detalhe-texto">${nota.procedimento || '-'}</div>
                    </div>
                </div>

                <!-- Diagnóstico -->
                <div class="detalhe-secao">
                    <h4><i class="fas fa-stethoscope"></i> Diagnóstico Pré-Operatório</h4>
                    <div class="detalhe-item full-width">
                        <div class="detalhe-texto">${nota.diagnostico || '-'}</div>
                    </div>
                </div>

                <!-- Descrição Detalhada -->
                <div class="detalhe-secao">
                    <h4><i class="fas fa-file-alt"></i> Descrição Detalhada do Procedimento</h4>
                    <div class="detalhe-item full-width">
                        <div class="detalhe-texto">${nota.descricao_cirurgia || '-'}</div>
                    </div>
                </div>

                <!-- Complicações (se houver) -->
                ${nota.complicacoes ? `
                <div class="detalhe-secao" style="border-left-color: #dc2626;">
                    <h4 style="color: #dc2626;"><i class="fas fa-exclamation-triangle"></i> Intercorrências/Complicações</h4>
                    <div class="detalhe-item full-width">
                        <div class="detalhe-texto" style="background: #fef2f2; border-color: #fecaca;">${nota.complicacoes}</div>
                    </div>
                </div>
                ` : ''}

                <!-- Conduta Pós-Operatória -->
                <div class="detalhe-secao">
                    <h4><i class="fas fa-heartbeat"></i> Conduta e Cuidados Pós-Operatórios</h4>
                    <div class="detalhe-item full-width">
                        <div class="detalhe-texto">${nota.pos_operatorio || '-'}</div>
                    </div>
                </div>

                <!-- Equipe Cirúrgica -->
                <div class="detalhe-secao">
                    <h4><i class="fas fa-users"></i> Equipe Cirúrgica</h4>
                    <div class="detalhe-grid">
                        <div class="detalhe-item">
                            <span class="detalhe-label">Anestesista</span>
                            <span class="detalhe-value">${nota.anestesista || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Tipo de Anestesia</span>
                            <span class="detalhe-value">${nota.tipo_anestesia || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Instrumentador</span>
                            <span class="detalhe-value">${nota.instrumentador || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Circulante</span>
                            <span class="detalhe-value">${nota.circulante || '-'}</span>
                        </div>
                    </div>
                </div>

                <!-- Informações do Registro -->
                <div class="detalhe-secao" style="background: #f0f9ff; border-left-color: #0284c7;">
                    <h4 style="color: #0284c7;"><i class="fas fa-info-circle"></i> Informações do Registro</h4>
                    <div class="detalhe-grid">
                        <div class="detalhe-item">
                            <span class="detalhe-label">ID da Nota</span>
                            <span class="detalhe-value" style="font-family: monospace; font-size: 12px;">${nota.id}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Data de Criação</span>
                            <span class="detalhe-value">${nota.created_at ? new Date(nota.created_at).toLocaleString('pt-BR') : '-'}</span>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Abre o modal
        document.getElementById('modalVisualizarNota').classList.add('show');
        document.body.style.overflow = 'hidden';
        
    } catch (error) {
        console.error('Erro ao visualizar nota:', error);
        alert('Erro ao carregar nota. Verifique o console para detalhes.');
    }
}

/**
 * Fecha o modal de visualização de nota
 */
function fecharModalNota() {
    document.getElementById('modalVisualizarNota').classList.remove('show');
    document.body.style.overflow = '';
    delete window.notaAtual;
}

/**
 * Gera PDF da nota atualmente em visualização
 */
async function gerarPDFModal() {
    if (window.notaAtual) {
        await gerarPDF(window.notaAtual.id);
    }
}

/**
 * Formata data para exibição no modal
 * @param {string} data - Data em formato ISO
 * @returns {string} Data formatada ou '-'
 */
function formatarDataModal(data) {
    if (!data) return '-';
    return new Date(data).toLocaleDateString('pt-BR');
}

async function gerarPDF(id) {
    try {
        // Buscar nota do Supabase ou localStorage
        let nota = null;
        
        // Tentar Supabase primeiro
        const { data, error } = await window.supabaseClient
            .from('notas_cirurgicas')
            .select('*')
            .eq('id', id)
            .single();
        
        if (data) {
            nota = data;
        } else {
            // Fallback para localStorage
            const notas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');
            nota = notas.find(n => n.id == id);
        }
        
        if (!nota) {
            alert('Nota não encontrada');
            return;
        }
        
        // Criar PDF
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        
        // Configurar fonte
        doc.setFont('helvetica');
        
        // Cabeçalho
        doc.setFontSize(20);
        doc.setTextColor(33, 94, 97);
        doc.text('NOTA CIRÚRGICA', 105, 20, { align: 'center' });
        
        // Logo ou linha divisória
        doc.setDrawColor(254, 127, 45);
        doc.setLineWidth(0.5);
        doc.line(20, 25, 190, 25);
        
        // Dados do Paciente
        doc.setFontSize(14);
        doc.setTextColor(33, 94, 97);
        doc.text('DADOS DO PACIENTE', 20, 35);
        
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        let y = 45;
        doc.text(`Nome: ${nota.paciente_nome || '-'}`, 20, y);
        doc.text(`Prontuário: ${nota.prontuario || '-'}`, 120, y);
        y += 8;
        doc.text(`Data de Nascimento: ${formatarDataPDF(nota.data_nascimento)}`, 20, y);
        doc.text(`Sexo: ${nota.sexo === 'M' ? 'Masculino' : nota.sexo === 'F' ? 'Feminino' : '-'}`, 120, y);
        
        // Dados do Procedimento
        y += 15;
        doc.setFontSize(14);
        doc.setTextColor(33, 94, 97);
        doc.text('DADOS DO PROCEDIMENTO', 20, y);
        
        y += 10;
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        doc.text(`Data da Cirurgia: ${formatarDataPDF(nota.data_cirurgia)}`, 20, y);
        doc.text(`Hora Início: ${nota.hora_inicio || '-'}`, 80, y);
        doc.text(`Hora Fim: ${nota.hora_fim || '-'}`, 130, y);
        y += 8;
        doc.text(`Cirurgião: ${nota.cirurgiao || '-'}`, 20, y);
        if (nota.valor_nota) {
            y += 8;
            doc.setTextColor(5, 150, 105);
            doc.text(`Valor da Nota: R$ ${parseFloat(nota.valor_nota).toFixed(2).replace('.', ',')}`, 20, y);
            doc.setTextColor(0, 0, 0);
        }
        y += 8;
        if (nota.auxiliar) {
            doc.text(`Auxiliar: ${nota.auxiliar}`, 20, y);
            y += 8;
        }
        
        // Procedimento
        y += 10;
        doc.setFontSize(14);
        doc.setTextColor(33, 94, 97);
        doc.text('PROCEDIMENTO REALIZADO', 20, y);
        y += 10;
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        
        const procedimento = nota.procedimento || '-';
        const procLines = doc.splitTextToSize(procedimento, 170);
        doc.text(procLines, 20, y);
        y += procLines.length * 6 + 10;
        
        // Diagnóstico
        if (y > 250) { doc.addPage(); y = 20; }
        doc.setFontSize(14);
        doc.setTextColor(33, 94, 97);
        doc.text('DIAGNÓSTICO PRÉ-OPERATÓRIO', 20, y);
        y += 10;
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        const diagLines = doc.splitTextToSize(nota.diagnostico || '-', 170);
        doc.text(diagLines, 20, y);
        y += diagLines.length * 6 + 10;
        
        // Descrição Cirúrgica
        if (y > 220) { doc.addPage(); y = 20; }
        doc.setFontSize(14);
        doc.setTextColor(33, 94, 97);
        doc.text('DESCRIÇÃO DETALHADA DO PROCEDIMENTO', 20, y);
        y += 10;
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        const descLines = doc.splitTextToSize(nota.descricao_cirurgia || '-', 170);
        doc.text(descLines, 20, y);
        y += descLines.length * 6 + 10;
        
        // Complicações
        if (nota.complicacoes) {
            if (y > 250) { doc.addPage(); y = 20; }
            doc.setFontSize(14);
            doc.setTextColor(200, 0, 0);
            doc.text('INTERCORRÊNCIAS/COMPLICAÇÕES', 20, y);
            y += 10;
            doc.setFontSize(11);
            doc.setTextColor(0, 0, 0);
            const compLines = doc.splitTextToSize(nota.complicacoes, 170);
            doc.text(compLines, 20, y);
            y += compLines.length * 6 + 10;
        }
        
        // Pós-operatório
        if (y > 220) { doc.addPage(); y = 20; }
        doc.setFontSize(14);
        doc.setTextColor(33, 94, 97);
        doc.text('CONDUTA E CUIDADOS PÓS-OPERATÓRIOS', 20, y);
        y += 10;
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        const posLines = doc.splitTextToSize(nota.pos_operatorio || '-', 170);
        doc.text(posLines, 20, y);
        y += posLines.length * 6 + 15;
        
        // Equipe
        if (y > 260) { doc.addPage(); y = 20; }
        doc.setFontSize(14);
        doc.setTextColor(33, 94, 97);
        doc.text('EQUIPE CIRÚRGICA', 20, y);
        y += 10;
        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        doc.text(`Anestesista: ${nota.anestesista || '-'}`, 20, y);
        doc.text(`Tipo Anestesia: ${nota.tipo_anestesia || '-'}`, 100, y);
        y += 8;
        doc.text(`Instrumentador: ${nota.instrumentador || '-'}`, 20, y);
        doc.text(`Circulante: ${nota.circulante || '-'}`, 100, y);
        
        // Rodapé
        doc.setFontSize(9);
        doc.setTextColor(128, 128, 128);
        doc.text(`SurgiNote - Nota Cirúrgica registrada em ${new Date().toLocaleString('pt-BR')}`, 105, 285, { align: 'center' });
        
        // Salvar PDF
        const nomeArquivo = `Nota_Cirurgica_${nota.paciente_nome?.replace(/\s+/g, '_') || nota.prontuario}.pdf`;
        doc.save(nomeArquivo);
        
        window.notasManager.mostrarToast('PDF gerado com sucesso!');
    } catch (error) {
        console.error('Erro ao gerar PDF:', error);
        alert('Erro ao gerar PDF. Verifique o console para detalhes.');
    }
}

function formatarDataPDF(data) {
    if (!data) return '-';
    return new Date(data).toLocaleDateString('pt-BR');
}

async function excluirNota(id) {
    if (!confirm('Deseja realmente excluir esta nota?')) return;
    
    try {
        const { error } = await window.supabaseClient
            .from('notas_cirurgicas')
            .delete()
            .eq('id', id);
        
        if (error) {
            // Excluir do localStorage se não conseguir no Supabase
            let notas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');
            notas = notas.filter(n => n.id !== id);
            localStorage.setItem('notas_cirurgicas', JSON.stringify(notas));
        }
        
        window.notasManager.mostrarToast('Nota excluída!');
        carregarNotas();
    } catch (error) {
        console.error('Erro ao excluir:', error);
    }
}

// Inicializar quando carregar a página
window.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('notaForm')) {
        window.notasManager = new NotasManager();
    }
});
