/**
 * Relatórios - JavaScript
 * Sistema completo de exportação e visualização de relatórios
 */

class RelatoriosManager {
    constructor() {
        this.supabase = window.supabaseClient;
        this.dados = [];
        this.filtros = {
            dataInicio: null,
            dataFim: null,
            tipo: 'cirurgias'
        };

        this.init();
    }

    init() {
        this.configurarEventListeners();
        this.definirDatasPadrao();
    }

    configurarEventListeners() {
        // Botão gerar relatório
        document.getElementById('btnGerarRelatorio').addEventListener('click', () => {
            this.gerarRelatorio();
        });

        // Botão limpar
        document.getElementById('btnLimpar').addEventListener('click', () => {
            this.limparFiltros();
        });
    }

    definirDatasPadrao() {
        const hoje = new Date();
        const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);

        document.getElementById('dataInicio').value = inicioMes.toISOString().split('T')[0];
        document.getElementById('dataFim').value = hoje.toISOString().split('T')[0];
    }

    async gerarRelatorio() {
        const dataInicio = document.getElementById('dataInicio').value;
        const dataFim = document.getElementById('dataFim').value;
        const tipo = document.getElementById('tipoRelatorio').value;

        if (!dataInicio || !dataFim) {
            this.mostrarToast('Selecione o período do relatório');
            return;
        }

        this.filtros = { dataInicio, dataFim, tipo };

        try {
            let dados = [];

            switch(tipo) {
                case 'cirurgias':
                    dados = await this.carregarCirurgias(dataInicio, dataFim);
                    break;
                case 'notas':
                    dados = await this.carregarNotas(dataInicio, dataFim);
                    break;
                case 'hospitais':
                    dados = await this.carregarHospitais();
                    break;
                case 'completo':
                    dados = await this.carregarDadosCompletos(dataInicio, dataFim);
                    break;
            }

            this.dados = dados;
            this.renderizarTabela(dados, tipo);
            this.atualizarResumo(dados, tipo);
            this.mostrarToast(`${dados.length} registros encontrados`);

        } catch (error) {
            console.error('Erro ao gerar relatório:', error);
            this.mostrarToast('Erro ao gerar relatório');
        }
    }

    async carregarCirurgias(dataInicio, dataFim) {
        try {
            const { data, error } = await this.supabase
                .from('cirurgias_agendadas')
                .select('*')
                .gte('data_cirurgia', dataInicio)
                .lte('data_cirurgia', dataFim)
                .order('data_cirurgia', { ascending: false });

            if (error && error.code === '42P01') {
                return this.carregarLocalStorage('cirurgias_agendadas', dataInicio, dataFim);
            }

            return data || [];
        } catch (error) {
            return this.carregarLocalStorage('cirurgias_agendadas', dataInicio, dataFim);
        }
    }

    async carregarNotas(dataInicio, dataFim) {
        try {
            const { data, error } = await this.supabase
                .from('notas_cirurgicas')
                .select('*')
                .gte('created_at', dataInicio)
                .lte('created_at', dataFim)
                .order('created_at', { ascending: false });

            if (error && error.code === '42P01') {
                return this.carregarLocalStorage('notas_cirurgicas', dataInicio, dataFim);
            }

            return data || [];
        } catch (error) {
            return this.carregarLocalStorage('notas_cirurgicas', dataInicio, dataFim);
        }
    }

    async carregarHospitais() {
        try {
            const { data, error } = await this.supabase
                .from('hospitais')
                .select('*')
                .order('nome');

            if (error && error.code === '42P01') {
                return JSON.parse(localStorage.getItem('hospitais') || '[]');
            }

            return data || [];
        } catch (error) {
            return JSON.parse(localStorage.getItem('hospitais') || '[]');
        }
    }

    async carregarDadosCompletos(dataInicio, dataFim) {
        const cirurgias = await this.carregarCirurgias(dataInicio, dataFim);
        return cirurgias;
    }

    carregarLocalStorage(tabela, dataInicio, dataFim) {
        const dados = JSON.parse(localStorage.getItem(tabela) || '[]');
        const campoData = tabela === 'notas_cirurgicas' ? 'created_at' : 'data_cirurgia';

        return dados.filter(item => {
            const data = item[campoData];
            return data >= dataInicio && data <= dataFim;
        });
    }

    renderizarTabela(dados, tipo) {
        const tbody = document.getElementById('corpoTabelaRelatorio');
        document.getElementById('totalRegistros').textContent = `${dados.length} registros encontrados`;

        if (dados.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center">
                        <div class="empty-message">
                            <i class="fas fa-inbox"></i>
                            <p>Nenhum registro encontrado para o período selecionado</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';

        if (tipo === 'hospitais') {
            html = dados.map(item => `
                <tr>
                    <td>-</td>
                    <td>${item.nome}</td>
                    <td>${item.endereco || '-'}</td>
                    <td>${item.telefone || '-'}</td>
                    <td><span class="status-badge confirmada">Cadastrado</span></td>
                </tr>
            `).join('');
        } else if (tipo === 'notas') {
            html = dados.map(item => `
                <tr>
                    <td>${new Date(item.created_at).toLocaleDateString('pt-BR')}</td>
                    <td>${item.paciente_nome}</td>
                    <td>${item.procedimento}</td>
                    <td>${item.hospital || '-'}</td>
                    <td><span class="status-badge concluida">Concluída</span></td>
                </tr>
            `).join('');
        } else {
            html = dados.map(item => `
                <tr>
                    <td>${new Date(item.data_cirurgia).toLocaleDateString('pt-BR')}</td>
                    <td>${item.paciente_nome}</td>
                    <td>${item.procedimento}</td>
                    <td>${item.hospital || '-'}</td>
                    <td><span class="status-badge ${item.status}">${this.formatarStatus(item.status)}</span></td>
                </tr>
            `).join('');
        }

        tbody.innerHTML = html;
    }

    atualizarResumo(dados, tipo) {
        document.getElementById('resumoTotal').textContent = dados.length;

        if (tipo === 'cirurgias' || tipo === 'completo') {
            const hospitaisUnicos = [...new Set(dados.map(d => d.hospital).filter(h => h))].length;
            const concluidas = dados.filter(d => d.status === 'concluida').length;
            const pendentes = dados.filter(d => ['agendada', 'confirmada'].includes(d.status)).length;

            document.getElementById('resumoHospitais').textContent = hospitaisUnicos;
            document.getElementById('resumoConcluidas').textContent = concluidas;
            document.getElementById('resumoPendentes').textContent = pendentes;
        } else if (tipo === 'notas') {
            document.getElementById('resumoHospitais').textContent = '-';
            document.getElementById('resumoConcluidas').textContent = dados.length;
            document.getElementById('resumoPendentes').textContent = '0';
        } else if (tipo === 'hospitais') {
            document.getElementById('resumoHospitais').textContent = dados.length;
            document.getElementById('resumoConcluidas').textContent = '-';
            document.getElementById('resumoPendentes').textContent = '-';
        }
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

    // Exportar PDF
    exportarPDF() {
        if (this.dados.length === 0) {
            this.mostrarToast('Gere um relatório primeiro');
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Título
        doc.setFontSize(18);
        doc.text('Relatório SurgiNote', 14, 20);

        // Período
        doc.setFontSize(12);
        doc.text(`Período: ${this.formatarData(this.filtros.dataInicio)} a ${this.formatarData(this.filtros.dataFim)}`, 14, 30);
        doc.text(`Tipo: ${this.filtros.tipo.toUpperCase()}`, 14, 38);
        doc.text(`Total: ${this.dados.length} registros`, 14, 46);

        // Tabela
        const dadosTabela = this.dados.map(item => [
            item.data_cirurgia ? new Date(item.data_cirurgia).toLocaleDateString('pt-BR') : '-',
            item.paciente_nome || item.nome || '-',
            item.procedimento || item.endereco || '-',
            item.hospital || item.telefone || '-',
            this.formatarStatus(item.status) || 'Cadastrado'
        ]);

        doc.autoTable({
            head: [['Data', 'Paciente/Nome', 'Procedimento/Endereço', 'Hospital/Telefone', 'Status']],
            body: dadosTabela,
            startY: 55,
            styles: { fontSize: 10, cellPadding: 2 },
            headStyles: { fillColor: [33, 94, 97], textColor: 255 },
            alternateRowStyles: { fillColor: [245, 251, 230] }
        });

        doc.save(`relatorio-${this.filtros.tipo}-${this.filtros.dataInicio}.pdf`);
        this.mostrarToast('PDF exportado com sucesso!');
    }

    // Exportar Excel
    exportarExcel() {
        if (this.dados.length === 0) {
            this.mostrarToast('Gere um relatório primeiro');
            return;
        }

        const dadosExcel = this.dados.map(item => ({
            'Data': item.data_cirurgia ? new Date(item.data_cirurgia).toLocaleDateString('pt-BR') : '-',
            'Paciente': item.paciente_nome || item.nome || '-',
            'Procedimento': item.procedimento || '-',
            'Hospital': item.hospital || '-',
            'Cirurgião': item.cirurgiao_principal || '-',
            'Status': this.formatarStatus(item.status) || '-',
            'Prioridade': item.prioridade || '-',
            'Sala': item.sala || '-'
        }));

        const ws = XLSX.utils.json_to_sheet(dadosExcel);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Relatório');

        XLSX.writeFile(wb, `relatorio-${this.filtros.tipo}-${this.filtros.dataInicio}.xlsx`);
        this.mostrarToast('Excel exportado com sucesso!');
    }

    // Exportar CSV
    exportarCSV() {
        if (this.dados.length === 0) {
            this.mostrarToast('Gere um relatório primeiro');
            return;
        }

        const headers = ['Data', 'Paciente', 'Procedimento', 'Hospital', 'Cirurgião', 'Status', 'Prioridade'];
        const csvContent = [
            headers.join(';'),
            ...this.dados.map(item => [
                item.data_cirurgia || item.created_at || '-',
                item.paciente_nome || item.nome || '-',
                item.procedimento || '-',
                item.hospital || '-',
                item.cirurgiao_principal || '-',
                item.status || '-',
                item.prioridade || '-'
            ].join(';'))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `relatorio-${this.filtros.tipo}-${this.filtros.dataInicio}.csv`;
        link.click();

        this.mostrarToast('CSV exportado com sucesso!');
    }

    // Exportar JSON
    exportarJSON() {
        if (this.dados.length === 0) {
            this.mostrarToast('Gere um relatório primeiro');
            return;
        }

        const dadosExport = {
            periodo: {
                inicio: this.filtros.dataInicio,
                fim: this.filtros.dataFim
            },
            tipo: this.filtros.tipo,
            total: this.dados.length,
            dados: this.dados,
            gerado_em: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(dadosExport, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `relatorio-${this.filtros.tipo}-${this.filtros.dataInicio}.json`;
        link.click();

        this.mostrarToast('JSON exportado com sucesso!');
    }

    formatarData(data) {
        return new Date(data).toLocaleDateString('pt-BR');
    }

    limparFiltros() {
        this.definirDatasPadrao();
        document.getElementById('tipoRelatorio').value = 'cirurgias';

        const tbody = document.getElementById('corpoTabelaRelatorio');
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center">
                    <div class="empty-message">
                        <i class="fas fa-file-alt"></i>
                        <p>Selecione um período e clique em "Gerar" para visualizar</p>
                    </div>
                </td>
            </tr>
        `;

        document.getElementById('totalRegistros').textContent = '0 registros encontrados';
        document.getElementById('resumoTotal').textContent = '0';
        document.getElementById('resumoHospitais').textContent = '0';
        document.getElementById('resumoConcluidas').textContent = '0';
        document.getElementById('resumoPendentes').textContent = '0';

        this.dados = [];
        this.mostrarToast('Filtros limpos');
    }

    mostrarToast(mensagem) {
        const toast = document.getElementById('toast');
        const toastMessage = document.getElementById('toastMessage');
        toastMessage.textContent = mensagem;
        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
}

// Inicialização
window.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('btnGerarRelatorio')) {
        window.relatoriosManager = new RelatoriosManager();
    }
});
