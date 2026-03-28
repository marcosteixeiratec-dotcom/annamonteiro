/**
 * Pesquisa de Notas Cirúrgicas - JavaScript
 */

class PesquisaNotasManager {
    constructor() {
        this.supabase = window.supabaseClient;
        this.resultados = [];
        this.paginaAtual = 1;
        this.itensPorPagina = 10;
        this.filtrosAvancadosVisiveis = false;
        
        this.init();
    }

    init() {
        this.configurarEventListeners();
        // Define datas padrão (último mês)
        const hoje = new Date();
        const umMesAtras = new Date();
        umMesAtras.setMonth(umMesAtras.getMonth() - 1);
        
        document.getElementById('filtroDataFim').value = hoje.toISOString().split('T')[0];
        document.getElementById('filtroDataInicio').value = umMesAtras.toISOString().split('T')[0];
    }

    configurarEventListeners() {
        // Botão buscar
        document.getElementById('btnBuscar').addEventListener('click', () => {
            this.realizarPesquisa();
        });

        // Enter no campo de pesquisa
        document.getElementById('pesquisaTexto').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.realizarPesquisa();
            }
        });

        // Toggle filtros avançados
        document.getElementById('btnToggleFiltros').addEventListener('click', () => {
            this.toggleFiltrosAvancados();
        });

        // Limpar pesquisa
        document.getElementById('btnLimparPesquisa').addEventListener('click', () => {
            this.limparPesquisa();
        });
    }

    toggleFiltrosAvancados() {
        const filtros = document.getElementById('filtrosAvancados');
        this.filtrosAvancadosVisiveis = !this.filtrosAvancadosVisiveis;
        
        if (this.filtrosAvancadosVisiveis) {
            filtros.classList.add('show');
            document.getElementById('btnToggleFiltros').innerHTML = '<i class="fas fa-chevron-up"></i> Ocultar Filtros';
        } else {
            filtros.classList.remove('show');
            document.getElementById('btnToggleFiltros').innerHTML = '<i class="fas fa-sliders-h"></i> Filtros Avançados';
        }
    }

    async realizarPesquisa() {
        const btnBuscar = document.getElementById('btnBuscar');
        btnBuscar.disabled = true;
        btnBuscar.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Buscando...';

        try {
            const texto = document.getElementById('pesquisaTexto').value.toLowerCase().trim();
            const dataInicio = document.getElementById('filtroDataInicio').value;
            const dataFim = document.getElementById('filtroDataFim').value;
            const cirurgiao = document.getElementById('filtroCirurgiao').value.toLowerCase().trim();
            const prontuario = document.getElementById('filtroProntuario').value.trim();

            // Busca do Supabase
            let query = this.supabase
                .from('notas_cirurgicas')
                .select('*')
                .order('data_cirurgia', { ascending: false });

            // Filtro de data
            if (dataInicio) {
                query = query.gte('data_cirurgia', dataInicio);
            }
            if (dataFim) {
                query = query.lte('data_cirurgia', dataFim);
            }

            const { data, error } = await query;

            if (error && error.code === '42P01') {
                // Fallback localStorage
                this.resultados = this.filtrarLocal(texto, dataInicio, dataFim, cirurgiao, prontuario);
            } else if (error) {
                throw error;
            } else {
                this.resultados = data || [];
                
                // Aplicar filtros adicionais client-side
                if (texto) {
                    this.resultados = this.resultados.filter(n => 
                        (n.paciente_nome && n.paciente_nome.toLowerCase().includes(texto)) ||
                        (n.procedimento && n.procedimento.toLowerCase().includes(texto)) ||
                        (n.diagnostico && n.diagnostico.toLowerCase().includes(texto)) ||
                        (n.cirurgiao && n.cirurgiao.toLowerCase().includes(texto)) ||
                        (n.descricao_cirurgia && n.descricao_cirurgia.toLowerCase().includes(texto))
                    );
                }

                if (cirurgiao) {
                    this.resultados = this.resultados.filter(n => 
                        n.cirurgiao && n.cirurgiao.toLowerCase().includes(cirurgiao)
                    );
                }

                if (prontuario) {
                    this.resultados = this.resultados.filter(n => 
                        n.prontuario && n.prontuario.includes(prontuario)
                    );
                }
            }

            this.paginaAtual = 1;
            this.renderizarResultados();

        } catch (error) {
            console.error('Erro na pesquisa:', error);
            this.mostrarToast('Erro ao realizar pesquisa');
            
            // Fallback localStorage
            const texto = document.getElementById('pesquisaTexto').value.toLowerCase().trim();
            const dataInicio = document.getElementById('filtroDataInicio').value;
            const dataFim = document.getElementById('filtroDataFim').value;
            const cirurgiao = document.getElementById('filtroCirurgiao').value.toLowerCase().trim();
            const prontuario = document.getElementById('filtroProntuario').value.trim();
            
            this.resultados = this.filtrarLocal(texto, dataInicio, dataFim, cirurgiao, prontuario);
            this.renderizarResultados();
        } finally {
            btnBuscar.disabled = false;
            btnBuscar.innerHTML = '<i class="fas fa-search"></i> Buscar';
        }
    }

    filtrarLocal(texto, dataInicio, dataFim, cirurgiao, prontuario) {
        let notas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');

        return notas.filter(n => {
            // Filtro de texto
            if (texto) {
                const campos = [
                    n.paciente_nome,
                    n.procedimento,
                    n.diagnostico,
                    n.cirurgiao,
                    n.descricao_cirurgia
                ].join(' ').toLowerCase();
                if (!campos.includes(texto)) return false;
            }

            // Filtro de data
            if (dataInicio && n.data_cirurgia < dataInicio) return false;
            if (dataFim && n.data_cirurgia > dataFim) return false;

            // Filtro de cirurgião
            if (cirurgiao && (!n.cirurgiao || !n.cirurgiao.toLowerCase().includes(cirurgiao))) return false;

            // Filtro de prontuário
            if (prontuario && (!n.prontuario || !n.prontuario.includes(prontuario))) return false;

            return true;
        });
    }

    renderizarResultados() {
        const tbody = document.getElementById('resultadosTableBody');
        const semResultados = document.getElementById('semResultados');
        const tabela = document.getElementById('resultadosTable');
        const totalBadge = document.getElementById('totalResultados');

        // Atualiza contador
        totalBadge.textContent = `${this.resultados.length} nota(s) encontrada(s)`;

        if (this.resultados.length === 0) {
            tabela.style.display = 'none';
            semResultados.style.display = 'block';
            document.getElementById('paginacao').innerHTML = '';
            return;
        }

        tabela.style.display = 'table';
        semResultados.style.display = 'none';

        // Paginação
        const inicio = (this.paginaAtual - 1) * this.itensPorPagina;
        const fim = inicio + this.itensPorPagina;
        const paginados = this.resultados.slice(inicio, fim);

        // Renderiza linhas
        tbody.innerHTML = paginados.map(nota => `
            <tr>
                <td>${this.formatarData(nota.data_cirurgia)}</td>
                <td><strong>${nota.paciente_nome || '-'}</strong></td>
                <td>${nota.prontuario || '-'}</td>
                <td>${this.truncarTexto(nota.procedimento, 40)}</td>
                <td>${nota.cirurgiao || '-'}</td>
                <td class="acoes-cell">
                    <button class="btn-icon view" onclick="window.pesquisaManager.visualizarNota('${nota.id}')" title="Visualizar">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="btn-icon pdf" onclick="window.pesquisaManager.gerarPDF('${nota.id}')" title="Gerar PDF">
                        <i class="fas fa-file-pdf"></i>
                    </button>
                </td>
            </tr>
        `).join('');

        this.renderizarPaginacao();
    }

    renderizarPaginacao() {
        const container = document.getElementById('paginacao');
        const totalPaginas = Math.ceil(this.resultados.length / this.itensPorPagina);

        if (totalPaginas <= 1) {
            container.innerHTML = '';
            return;
        }

        let html = `
            <button class="btn-pagina" onclick="window.pesquisaManager.irParaPagina(${this.paginaAtual - 1})" 
                ${this.paginaAtual === 1 ? 'disabled' : ''}>
                <i class="fas fa-chevron-left"></i>
            </button>
        `;

        for (let i = 1; i <= totalPaginas; i++) {
            if (i === 1 || i === totalPaginas || (i >= this.paginaAtual - 1 && i <= this.paginaAtual + 1)) {
                html += `
                    <button class="btn-pagina ${i === this.paginaAtual ? 'active' : ''}" 
                        onclick="window.pesquisaManager.irParaPagina(${i})">${i}</button>
                `;
            } else if (i === this.paginaAtual - 2 || i === this.paginaAtual + 2) {
                html += `<span class="btn-pagina" style="cursor: default;">...</span>`;
            }
        }

        html += `
            <button class="btn-pagina" onclick="window.pesquisaManager.irParaPagina(${this.paginaAtual + 1})" 
                ${this.paginaAtual === totalPaginas ? 'disabled' : ''}>
                <i class="fas fa-chevron-right"></i>
            </button>
        `;

        container.innerHTML = html;
    }

    irParaPagina(pagina) {
        const totalPaginas = Math.ceil(this.resultados.length / this.itensPorPagina);
        if (pagina < 1 || pagina > totalPaginas) return;
        
        this.paginaAtual = pagina;
        this.renderizarResultados();
        
        // Scroll para o topo da tabela
        document.querySelector('.resultados-card').scrollIntoView({ behavior: 'smooth' });
    }

    limparPesquisa() {
        document.getElementById('pesquisaTexto').value = '';
        document.getElementById('filtroCirurgiao').value = '';
        document.getElementById('filtroProntuario').value = '';
        
        // Mantém as datas
        const hoje = new Date();
        const umMesAtras = new Date();
        umMesAtras.setMonth(umMesAtras.getMonth() - 1);
        
        document.getElementById('filtroDataFim').value = hoje.toISOString().split('T')[0];
        document.getElementById('filtroDataInicio').value = umMesAtras.toISOString().split('T')[0];

        this.resultados = [];
        this.paginaAtual = 1;
        
        document.getElementById('resultadosTableBody').innerHTML = '';
        document.getElementById('resultadosTable').style.display = 'none';
        document.getElementById('semResultados').style.display = 'none';
        document.getElementById('totalResultados').textContent = '0 notas encontradas';
        document.getElementById('paginacao').innerHTML = '';

        // Esconde filtros avançados
        if (this.filtrosAvancadosVisiveis) {
            this.toggleFiltrosAvancados();
        }
    }

    async visualizarNota(id) {
        try {
            let nota = null;
            
            const { data, error } = await this.supabase
                .from('notas_cirurgicas')
                .select('*')
                .eq('id', id)
                .single();
            
            if (data) {
                nota = data;
            } else {
                const notas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');
                nota = notas.find(n => n.id == id);
            }
            
            if (!nota) {
                alert('Nota não encontrada');
                return;
            }

            window.notaAtual = nota;
            
            const container = document.getElementById('detalhesNota');
            container.innerHTML = this.gerarHTMLDetalhes(nota);

            document.getElementById('modalVisualizarNota').classList.add('show');
            document.body.style.overflow = 'hidden';
            
        } catch (error) {
            console.error('Erro ao visualizar nota:', error);
            alert('Erro ao carregar nota');
        }
    }

    gerarHTMLDetalhes(nota) {
        return `
            <div class="detalhes-nota">
                <div class="detalhe-secao">
                    <h4><i class="fas fa-user-injured"></i> Dados do Paciente</h4>
                    <div class="detalhe-grid">
                        <div class="detalhe-item">
                            <span class="detalhe-label">Nome</span>
                            <span class="detalhe-value">${nota.paciente_nome || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Prontuário</span>
                            <span class="detalhe-value">${nota.prontuario || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Data Nasc.</span>
                            <span class="detalhe-value">${this.formatarData(nota.data_nascimento)}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Sexo</span>
                            <span class="detalhe-value">${nota.sexo === 'M' ? 'Masculino' : nota.sexo === 'F' ? 'Feminino' : '-'}</span>
                        </div>
                    </div>
                </div>

                <div class="detalhe-secao">
                    <h4><i class="fas fa-procedures"></i> Procedimento</h4>
                    <div class="detalhe-grid">
                        <div class="detalhe-item">
                            <span class="detalhe-label">Data</span>
                            <span class="detalhe-value">${this.formatarData(nota.data_cirurgia)}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Hora</span>
                            <span class="detalhe-value">${nota.hora_inicio || '-'} ${nota.hora_fim ? 'às ' + nota.hora_fim : ''}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Cirurgião</span>
                            <span class="detalhe-value">${nota.cirurgiao || '-'}</span>
                        </div>
                        ${nota.auxiliar ? `
                        <div class="detalhe-item">
                            <span class="detalhe-label">Auxiliar</span>
                            <span class="detalhe-value">${nota.auxiliar}</span>
                        </div>
                        ` : ''}
                    </div>
                    <div class="detalhe-item full-width mt-20">
                        <span class="detalhe-label">Procedimento Realizado</span>
                        <div class="detalhe-texto">${nota.procedimento || '-'}</div>
                    </div>
                </div>

                <div class="detalhe-secao">
                    <h4><i class="fas fa-stethoscope"></i> Diagnóstico</h4>
                    <div class="detalhe-item full-width">
                        <div class="detalhe-texto">${nota.diagnostico || '-'}</div>
                    </div>
                </div>

                <div class="detalhe-secao">
                    <h4><i class="fas fa-file-alt"></i> Descrição Cirúrgica</h4>
                    <div class="detalhe-item full-width">
                        <div class="detalhe-texto">${nota.descricao_cirurgia || '-'}</div>
                    </div>
                </div>

                ${nota.complicacoes ? `
                <div class="detalhe-secao" style="border-left-color: #dc2626;">
                    <h4 style="color: #dc2626;"><i class="fas fa-exclamation-triangle"></i> Complicações</h4>
                    <div class="detalhe-item full-width">
                        <div class="detalhe-texto" style="background: #fef2f2; border-color: #fecaca;">${nota.complicacoes}</div>
                    </div>
                </div>
                ` : ''}

                <div class="detalhe-secao">
                    <h4><i class="fas fa-heartbeat"></i> Conduta Pós-Operatória</h4>
                    <div class="detalhe-item full-width">
                        <div class="detalhe-texto">${nota.pos_operatorio || '-'}</div>
                    </div>
                </div>

                <div class="detalhe-secao">
                    <h4><i class="fas fa-users"></i> Equipe</h4>
                    <div class="detalhe-grid">
                        <div class="detalhe-item">
                            <span class="detalhe-label">Anestesista</span>
                            <span class="detalhe-value">${nota.anestesista || '-'}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Anestesia</span>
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

                <div class="detalhe-secao" style="background: #f0f9ff; border-left-color: #0284c7;">
                    <h4 style="color: #0284c7;"><i class="fas fa-info-circle"></i> Registro</h4>
                    <div class="detalhe-grid">
                        <div class="detalhe-item">
                            <span class="detalhe-label">ID</span>
                            <span class="detalhe-value" style="font-family: monospace; font-size: 12px;">${nota.id}</span>
                        </div>
                        <div class="detalhe-item">
                            <span class="detalhe-label">Criado em</span>
                            <span class="detalhe-value">${nota.created_at ? new Date(nota.created_at).toLocaleString('pt-BR') : '-'}</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    async gerarPDF(id) {
        // Reutiliza função do notas.js se disponível, ou implementa própria
        if (typeof window.gerarPDF === 'function') {
            await window.gerarPDF(id);
        } else {
            alert('Função de PDF em desenvolvimento');
        }
    }

    formatarData(data) {
        if (!data) return '-';
        return new Date(data).toLocaleDateString('pt-BR');
    }

    truncarTexto(texto, limite) {
        if (!texto) return '-';
        return texto.length > limite ? texto.substring(0, limite) + '...' : texto;
    }

    mostrarToast(mensagem) {
        const toast = document.getElementById('toast');
        document.getElementById('toastMessage').textContent = mensagem;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }
}

// Funções globais
function fecharModalNota() {
    document.getElementById('modalVisualizarNota').classList.remove('show');
    document.body.style.overflow = '';
    delete window.notaAtual;
}

async function gerarPDFModal() {
    if (window.notaAtual && window.pesquisaManager) {
        await window.pesquisaManager.gerarPDF(window.notaAtual.id);
    }
}

// Inicialização
window.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('pesquisaTexto')) {
        window.pesquisaManager = new PesquisaNotasManager();
    }
});
