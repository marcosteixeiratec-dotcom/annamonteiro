/**
 * Dashboard - JavaScript
 * Dashboard completo com gráficos integrados
 */

class DashboardManager {
    constructor() {
        this.supabase = window.supabaseClient;
        this.periodoDias = 7;
        this.graficos = {};
        
        this.init();
    }

    init() {
        this.configurarEventListeners();
        this.carregarDados();
    }

    configurarEventListeners() {
        // Seletor de período
        document.querySelectorAll('.btn-periodo').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.btn-periodo').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.periodoDias = parseInt(e.target.dataset.periodo);
                this.carregarDados();
            });
        });
    }

    async carregarDados() {
        try {
            const dataInicio = new Date();
            dataInicio.setDate(dataInicio.getDate() - this.periodoDias);
            const dataInicioStr = dataInicio.toISOString().split('T')[0];

            // Carregar cirurgias
            const { data: cirurgias, error: errorCirurgias } = await this.supabase
                .from('cirurgias_agendadas')
                .select('*')
                .gte('data_cirurgia', dataInicioStr);

            // Carregar notas
            const { data: notas, error: errorNotas } = await this.supabase
                .from('notas_cirurgicas')
                .select('*')
                .gte('created_at', dataInicio.toISOString());

            // Carregar hospitais
            const { data: hospitais, error: errorHospitais } = await this.supabase
                .from('hospitais')
                .select('*');

            if (errorCirurgias && errorCirurgias.code === '42P01') {
                // Fallback localStorage
                const todasCirurgias = JSON.parse(localStorage.getItem('cirurgias_agendadas') || '[]');
                const todasNotas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');
                const todosHospitais = JSON.parse(localStorage.getItem('hospitais') || '[]');
                
                this.processarDados(todasCirurgias, todasNotas, todosHospitais);
            } else {
                this.processarDados(cirurgias || [], notas || [], hospitais || []);
            }

        } catch (error) {
            console.error('Erro ao carregar dados:', error);
            // Usar dados do localStorage como fallback
            const cirurgias = JSON.parse(localStorage.getItem('cirurgias_agendadas') || '[]');
            const notas = JSON.parse(localStorage.getItem('notas_cirurgicas') || '[]');
            const hospitais = JSON.parse(localStorage.getItem('hospitais') || '[]');
            this.processarDados(cirurgias, notas, hospitais);
        }
    }

    processarDados(cirurgias, notas, hospitais) {
        // Atualizar cards de estatísticas
        this.atualizarStats(cirurgias, notas, hospitais);
        
        // Criar/atualizar gráficos
        this.criarGraficoCirurgiasPeriodo(cirurgias);
        this.criarGraficoStatus(cirurgias);
        this.criarGraficoHospitais(cirurgias);
        this.criarGraficoPapel(cirurgias);
        this.criarGraficoPrioridades(cirurgias);
        
        // Atualizar listas
        this.atualizarCirurgiasRecentes(cirurgias);
        this.atualizarNotasRecentes(notas);
        this.atualizarProximasCirurgias(cirurgias);
    }

    atualizarStats(cirurgias, notas, hospitais) {
        // Total de cirurgias (concluídas)
        const totalCirurgias = cirurgias.filter(c => c.status === 'concluida').length;
        document.getElementById('totalCirurgias').textContent = totalCirurgias;

        // Total de notas
        document.getElementById('totalNotas').textContent = notas.length;

        // Total de hospitais
        document.getElementById('totalHospitais').textContent = hospitais.length;

        // Cirurgias agendadas (futuras)
        const hoje = new Date().toISOString().split('T')[0];
        const agendadas = cirurgias.filter(c => 
            c.data_cirurgia >= hoje && 
            ['agendada', 'confirmada'].includes(c.status)
        ).length;
        document.getElementById('totalAgendadas').textContent = agendadas;
    }

    criarGraficoCirurgiasPeriodo(cirurgias) {
        const ctx = document.getElementById('graficoCirurgiasPeriodo');
        if (!ctx) return;

        // Agrupar cirurgias por data
        const dadosPorData = {};
        const hoje = new Date();
        
        for (let i = this.periodoDias - 1; i >= 0; i--) {
            const data = new Date(hoje);
            data.setDate(data.getDate() - i);
            const dataStr = data.toISOString().split('T')[0];
            dadosPorData[dataStr] = 0;
        }

        cirurgias.forEach(c => {
            if (dadosPorData.hasOwnProperty(c.data_cirurgia)) {
                dadosPorData[c.data_cirurgia]++;
            }
        });

        const labels = Object.keys(dadosPorData).map(data => {
            const date = new Date(data);
            return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
        });
        const dados = Object.values(dadosPorData);

        if (this.graficos.cirurgiasPeriodo) {
            this.graficos.cirurgiasPeriodo.destroy();
        }

        this.graficos.cirurgiasPeriodo = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Cirurgias',
                    data: dados,
                    borderColor: '#215E61',
                    backgroundColor: 'rgba(33, 94, 97, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#215E61',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 5,
                    pointHoverRadius: 7
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 }
                    }
                }
            }
        });
    }

    criarGraficoStatus(cirurgias) {
        const ctx = document.getElementById('graficoStatus');
        if (!ctx) return;

        const statusCount = {};
        cirurgias.forEach(c => {
            statusCount[c.status] = (statusCount[c.status] || 0) + 1;
        });

        const statusLabels = {
            agendada: 'Agendada',
            confirmada: 'Confirmada',
            em_andamento: 'Em Andamento',
            concluida: 'Concluída',
            cancelada: 'Cancelada',
            suspensa: 'Suspensa'
        };

        const labels = Object.keys(statusCount).map(s => statusLabels[s] || s);
        const dados = Object.values(statusCount);
        const cores = ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#6b7280'];

        if (this.graficos.status) {
            this.graficos.status.destroy();
        }

        this.graficos.status = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: dados,
                    backgroundColor: cores,
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { padding: 15, usePointStyle: true }
                    }
                }
            }
        });
    }

    criarGraficoHospitais(cirurgias) {
        const ctx = document.getElementById('graficoHospitais');
        if (!ctx) return;

        const hospitalCount = {};
        cirurgias.forEach(c => {
            if (c.hospital) {
                hospitalCount[c.hospital] = (hospitalCount[c.hospital] || 0) + 1;
            }
        });

        // Pegar top 5 hospitais
        const sorted = Object.entries(hospitalCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        const labels = sorted.map(item => item[0]);
        const dados = sorted.map(item => item[1]);

        if (this.graficos.hospitais) {
            this.graficos.hospitais.destroy();
        }

        this.graficos.hospitais = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Cirurgias',
                    data: dados,
                    backgroundColor: '#215E61',
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { stepSize: 1 } }
                }
            }
        });
    }

    criarGraficoPapel(cirurgias) {
        const ctx = document.getElementById('graficoPapel');
        if (!ctx) return;

        // Simulação - na prática, isso viria do contexto do usuário logado
        const papelCount = {
            'Cirurgião Principal': cirurgias.filter(c => c.cirurgiao_principal).length,
            'Auxiliar': cirurgias.filter(c => c.cirurgiao_auxiliar).length,
            'Anestesista': cirurgias.filter(c => c.anestesista).length,
            'Instrumentador': cirurgias.filter(c => c.instrumentador).length
        };

        const labels = Object.keys(papelCount);
        const dados = Object.values(papelCount);

        if (this.graficos.papel) {
            this.graficos.papel.destroy();
        }

        this.graficos.papel = new Chart(ctx, {
            type: 'polarArea',
            data: {
                labels: labels,
                datasets: [{
                    data: dados,
                    backgroundColor: [
                        'rgba(33, 94, 97, 0.7)',
                        'rgba(254, 127, 45, 0.7)',
                        'rgba(124, 58, 237, 0.7)',
                        'rgba(16, 185, 129, 0.7)'
                    ],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { padding: 10, usePointStyle: true }
                    }
                }
            }
        });
    }

    criarGraficoPrioridades(cirurgias) {
        const ctx = document.getElementById('graficoPrioridades');
        if (!ctx) return;

        const prioridadeCount = { normal: 0, urgente: 0, eletiva: 0 };
        cirurgias.forEach(c => {
            if (prioridadeCount.hasOwnProperty(c.prioridade)) {
                prioridadeCount[c.prioridade]++;
            }
        });

        const labels = ['Normal', 'Urgente', 'Eletiva'];
        const dados = [prioridadeCount.normal, prioridadeCount.urgente, prioridadeCount.eletiva];

        if (this.graficos.prioridades) {
            this.graficos.prioridades.destroy();
        }

        this.graficos.prioridades = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: labels,
                datasets: [{
                    data: dados,
                    backgroundColor: ['#3b82f6', '#ef4444', '#10b981'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { padding: 15, usePointStyle: true }
                    }
                }
            }
        });
    }

    atualizarCirurgiasRecentes(cirurgias) {
        const container = document.getElementById('cirurgiasRecentes');
        const recentes = cirurgias
            .sort((a, b) => new Date(b.created_at || b.data_cirurgia) - new Date(a.created_at || a.data_cirurgia))
            .slice(0, 5);

        if (recentes.length === 0) {
            container.innerHTML = `
                <div class="empty-message">
                    <i class="fas fa-procedures"></i>
                    <p>Nenhuma cirurgia registrada</p>
                </div>
            `;
            return;
        }

        container.innerHTML = recentes.map(c => `
            <div class="atividade-item">
                <div class="atividade-icon cirurgia">
                    <i class="fas fa-procedures"></i>
                </div>
                <div class="atividade-info">
                    <div class="atividade-titulo">${c.paciente_nome}</div>
                    <div class="atividade-detalhes">
                        <span><i class="fas fa-hospital"></i> ${c.hospital || '-'}</span>
                        <span><i class="fas fa-user-md"></i> ${c.procedimento}</span>
                    </div>
                </div>
                <div class="atividade-data">${new Date(c.data_cirurgia).toLocaleDateString('pt-BR')}</div>
            </div>
        `).join('');
    }

    atualizarNotasRecentes(notas) {
        const container = document.getElementById('notasRecentes');
        const recentes = notas
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .slice(0, 5);

        if (recentes.length === 0) {
            container.innerHTML = `
                <div class="empty-message">
                    <i class="fas fa-file-medical"></i>
                    <p>Nenhuma nota registrada</p>
                </div>
            `;
            return;
        }

        container.innerHTML = recentes.map(n => `
            <div class="atividade-item">
                <div class="atividade-icon nota">
                    <i class="fas fa-file-medical"></i>
                </div>
                <div class="atividade-info">
                    <div class="atividade-titulo">${n.paciente_nome}</div>
                    <div class="atividade-detalhes">
                        <span><i class="fas fa-procedures"></i> ${n.procedimento}</span>
                    </div>
                </div>
                <div class="atividade-data">${new Date(n.created_at).toLocaleDateString('pt-BR')}</div>
            </div>
        `).join('');
    }

    atualizarProximasCirurgias(cirurgias) {
        const container = document.getElementById('proximasCirurgias');
        const hoje = new Date().toISOString().split('T')[0];
        
        const proximas = cirurgias
            .filter(c => c.data_cirurgia >= hoje && ['agendada', 'confirmada'].includes(c.status))
            .sort((a, b) => new Date(a.data_cirurgia + 'T' + a.hora_inicio) - new Date(b.data_cirurgia + 'T' + b.hora_inicio))
            .slice(0, 5);

        if (proximas.length === 0) {
            container.innerHTML = `
                <div class="empty-message">
                    <i class="fas fa-calendar-day"></i>
                    <p>Nenhuma cirurgia agendada</p>
                </div>
            `;
            return;
        }

        container.innerHTML = proximas.map(c => `
            <div class="atividade-item">
                <div class="atividade-icon cirurgia">
                    <i class="fas fa-calendar-check"></i>
                </div>
                <div class="atividade-info">
                    <div class="atividade-titulo">${c.paciente_nome}</div>
                    <div class="atividade-detalhes">
                        <span><i class="fas fa-clock"></i> ${c.hora_inicio?.substring(0, 5) || '--:--'}</span>
                        <span><i class="fas fa-hospital"></i> ${c.hospital || '-'}</span>
                        <span><i class="fas fa-procedures"></i> ${c.procedimento}</span>
                    </div>
                </div>
                <div class="atividade-data">${new Date(c.data_cirurgia).toLocaleDateString('pt-BR')}</div>
            </div>
        `).join('');
    }
}

// Inicialização
window.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('graficoCirurgiasPeriodo')) {
        window.dashboardManager = new DashboardManager();
    }
});
