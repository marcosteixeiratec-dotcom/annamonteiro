-- Script para criar tabela de Notas Cirúrgicas no Supabase
-- Execute este script no SQL Editor do Supabase (https://ryyuxphxxelvbsewcgbt.supabase.co)

-- Criar tabela de notas cirúrgicas
CREATE TABLE IF NOT EXISTS notas_cirurgicas (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Dados do Paciente
    paciente_nome VARCHAR(255) NOT NULL,
    prontuario VARCHAR(100) NOT NULL,
    data_nascimento DATE,
    sexo CHAR(1) CHECK (sexo IN ('M', 'F')),
    
    -- Dados do Procedimento
    data_cirurgia DATE NOT NULL,
    hora_inicio TIME,
    hora_fim TIME,
    cirurgiao VARCHAR(255) NOT NULL,
    auxiliar VARCHAR(255),
    procedimento TEXT NOT NULL,
    
    -- Nota Cirúrgica
    diagnostico TEXT NOT NULL,
    descricao_cirurgia TEXT NOT NULL,
    complicacoes TEXT,
    pos_operatorio TEXT NOT NULL,
    
    -- Equipe e Anestesia
    anestesista VARCHAR(255),
    tipo_anestesia VARCHAR(50) CHECK (tipo_anestesia IN ('geral', 'local', 'regional', 'sedação')),
    instrumentador VARCHAR(255),
    circulante VARCHAR(255),
    
    -- Dados Financeiros
    valor_nota DECIMAL(10, 2),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Criar índices para melhor performance
CREATE INDEX IF NOT EXISTS idx_notas_user_id ON notas_cirurgicas(user_id);
CREATE INDEX IF NOT EXISTS idx_notas_prontuario ON notas_cirurgicas(prontuario);
CREATE INDEX IF NOT EXISTS idx_notas_data_cirurgia ON notas_cirurgicas(data_cirurgia);
CREATE INDEX IF NOT EXISTS idx_notas_paciente ON notas_cirurgicas(paciente_nome);
CREATE INDEX IF NOT EXISTS idx_notas_created ON notas_cirurgicas(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notas_valor ON notas_cirurgicas(valor_nota);

-- Habilitar Row Level Security
ALTER TABLE notas_cirurgicas ENABLE ROW LEVEL SECURITY;

-- Remover políticas existentes (se houver)
DROP POLICY IF EXISTS "Usuários veem apenas suas notas" ON notas_cirurgicas;
DROP POLICY IF EXISTS "Usuários inserem suas próprias notas" ON notas_cirurgicas;
DROP POLICY IF EXISTS "Usuários atualizam suas próprias notas" ON notas_cirurgicas;
DROP POLICY IF EXISTS "Usuários deletam suas próprias notas" ON notas_cirurgicas;

-- Política: Usuários só podem ver suas próprias notas
CREATE POLICY "Usuários veem apenas suas notas" 
ON notas_cirurgicas 
FOR SELECT 
TO authenticated 
USING (auth.uid() = user_id);

-- Política: Usuários só podem inserir notas para si mesmos
CREATE POLICY "Usuários inserem suas próprias notas" 
ON notas_cirurgicas 
FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = user_id);

-- Política: Usuários só podem atualizar suas próprias notas
CREATE POLICY "Usuários atualizam suas próprias notas" 
ON notas_cirurgicas 
FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id);

-- Política: Usuários só podem deletar suas próprias notas
CREATE POLICY "Usuários deletam suas próprias notas" 
ON notas_cirurgicas 
FOR DELETE 
TO authenticated 
USING (auth.uid() = user_id);

-- Função para atualizar o updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger para atualizar updated_at
DROP TRIGGER IF EXISTS update_notas_updated_at ON notas_cirurgicas;
CREATE TRIGGER update_notas_updated_at
    BEFORE UPDATE ON notas_cirurgicas
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comentários para documentação
COMMENT ON COLUMN notas_cirurgicas.valor_nota IS 'Valor monetário da nota cirúrgica (em R$)';

-- ============================================================
-- TABELA: CIRURGIAS AGENDADAS (Mapa Cirúrgico)
-- ============================================================

-- Criar tabela de cirurgias agendadas
CREATE TABLE IF NOT EXISTS cirurgias_agendadas (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Dados do Paciente
    paciente_nome VARCHAR(255) NOT NULL,
    prontuario VARCHAR(100) NOT NULL,
    data_nascimento DATE,
    sexo CHAR(1) CHECK (sexo IN ('M', 'F')),
    convenio VARCHAR(100),
    
    -- Dados da Cirurgia
    data_cirurgia DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fim TIME,
    hospital VARCHAR(255) NOT NULL,  -- Hospital/Local onde será realizada
    sala VARCHAR(50),                -- Sala (opcional, nem todos hospitais têm controle)
    procedimento TEXT NOT NULL,
    
    -- Equipe Cirúrgica
    cirurgiao_principal VARCHAR(255) NOT NULL,
    cirurgiao_auxiliar VARCHAR(255),
    anestesista VARCHAR(255),
    tipo_anestesia VARCHAR(50) CHECK (tipo_anestesia IN ('geral', 'local', 'regional', 'sedação')),
    instrumentador VARCHAR(255),
    circulante VARCHAR(255),
    
    -- Detalhes Técnicos
    posicao VARCHAR(50) CHECK (posicao IN ('decubito_dorsal', 'decubito_ventral', 'decubito_lateral', 'lithotomia', 'fowler', 'trendelemburg')),
    porte VARCHAR(20) CHECK (porte IN ('pequeno', 'medio', 'grande', 'especial')),
    lateralidade VARCHAR(20) CHECK (lateralidade IN ('direito', 'esquerdo', 'bilateral')),
    
    -- Informações Adicionais
    observacoes TEXT,
    material_especial TEXT,
    
    -- Status e Origem
    status VARCHAR(20) DEFAULT 'agendada' CHECK (status IN ('agendada', 'confirmada', 'em_andamento', 'concluida', 'cancelada', 'suspensa')),
    prioridade VARCHAR(20) DEFAULT 'normal' CHECK (prioridade IN ('normal', 'urgente', 'eletiva')),
    origem VARCHAR(50) CHECK (origem IN ('internacao', 'ambulatorial', 'pronto_socorro', 'transferencia')),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Criar índices para melhor performance nas consultas do mapa
CREATE INDEX IF NOT EXISTS idx_cirurgias_user_id ON cirurgias_agendadas(user_id);
CREATE INDEX IF NOT EXISTS idx_cirurgias_data ON cirurgias_agendadas(data_cirurgia);
CREATE INDEX IF NOT EXISTS idx_cirurgias_sala ON cirurgias_agendadas(sala);
CREATE INDEX IF NOT EXISTS idx_cirurgias_status ON cirurgias_agendadas(status);
CREATE INDEX IF NOT EXISTS idx_cirurgias_hora ON cirurgias_agendadas(hora_inicio);
CREATE INDEX IF NOT EXISTS idx_cirurgias_data_sala ON cirurgias_agendadas(data_cirurgia, sala);
CREATE INDEX IF NOT EXISTS idx_cirurgias_paciente ON cirurgias_agendadas(paciente_nome);
CREATE INDEX IF NOT EXISTS idx_cirurgias_cirurgiao ON cirurgias_agendadas(cirurgiao_principal);

-- Habilitar Row Level Security
ALTER TABLE cirurgias_agendadas ENABLE ROW LEVEL SECURITY;

-- Remover políticas existentes (se houver)
DROP POLICY IF EXISTS "Usuários veem apenas suas cirurgias" ON cirurgias_agendadas;
DROP POLICY IF EXISTS "Usuários inserem suas próprias cirurgias" ON cirurgias_agendadas;
DROP POLICY IF EXISTS "Usuários atualizam suas próprias cirurgias" ON cirurgias_agendadas;
DROP POLICY IF EXISTS "Usuários deletam suas próprias cirurgias" ON cirurgias_agendadas;

-- Políticas de acesso (mesmo padrão da tabela notas_cirurgicas)
CREATE POLICY "Usuários veem apenas suas cirurgias" 
ON cirurgias_agendadas 
FOR SELECT 
TO authenticated 
USING (auth.uid() = user_id);

CREATE POLICY "Usuários inserem suas próprias cirurgias" 
ON cirurgias_agendadas 
FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários atualizam suas próprias cirurgias" 
ON cirurgias_agendadas 
FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id);

CREATE POLICY "Usuários deletam suas próprias cirurgias" 
ON cirurgias_agendadas 
FOR DELETE 
TO authenticated 
USING (auth.uid() = user_id);

-- Trigger para atualizar updated_at na tabela cirurgias
DROP TRIGGER IF EXISTS update_cirurgias_updated_at ON cirurgias_agendadas;
CREATE TRIGGER update_cirurgias_updated_at
    BEFORE UPDATE ON cirurgias_agendadas
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comentários nas colunas para documentação
COMMENT ON TABLE cirurgias_agendadas IS 'Tabela para agendamento e controle de cirurgias no mapa cirúrgico';
COMMENT ON COLUMN cirurgias_agendadas.status IS 'Status da cirurgia: agendada, confirmada, em_andamento, concluida, cancelada, suspensa';
COMMENT ON COLUMN cirurgias_agendadas.prioridade IS 'Prioridade: normal, urgente, eletiva';
COMMENT ON COLUMN cirurgias_agendadas.porte IS 'Porte cirúrgico: pequeno, medio, grande, especial';

-- ============================================================
-- TABELA: HOSPITAIS (Cadastro de hospitais/locais de trabalho)
-- ============================================================

CREATE TABLE IF NOT EXISTS hospitais (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Dados do Hospital
    nome VARCHAR(255) NOT NULL,
    telefone VARCHAR(50),
    email VARCHAR(255),
    
    -- Endereço
    endereco TEXT,
    
    -- Observações
    observacoes TEXT,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Criar índices
CREATE INDEX IF NOT EXISTS idx_hospitais_user_id ON hospitais(user_id);
CREATE INDEX IF NOT EXISTS idx_hospitais_nome ON hospitais(nome);

-- Habilitar Row Level Security
ALTER TABLE hospitais ENABLE ROW LEVEL SECURITY;

-- Remover políticas existentes (se houver)
DROP POLICY IF EXISTS "Usuários veem apenas seus hospitais" ON hospitais;
DROP POLICY IF EXISTS "Usuários inserem seus próprios hospitais" ON hospitais;
DROP POLICY IF EXISTS "Usuários atualizam seus próprios hospitais" ON hospitais;
DROP POLICY IF EXISTS "Usuários deletam seus próprios hospitais" ON hospitais;

-- Políticas de acesso
CREATE POLICY "Usuários veem apenas seus hospitais" 
ON hospitais 
FOR SELECT 
TO authenticated 
USING (auth.uid() = user_id);

CREATE POLICY "Usuários inserem seus próprios hospitais" 
ON hospitais 
FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários atualizam seus próprios hospitais" 
ON hospitais 
FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id);

CREATE POLICY "Usuários deletam seus próprios hospitais" 
ON hospitais 
FOR DELETE 
TO authenticated 
USING (auth.uid() = user_id);

-- Trigger para atualizar updated_at
DROP TRIGGER IF EXISTS update_hospitais_updated_at ON hospitais;
CREATE TRIGGER update_hospitais_updated_at
    BEFORE UPDATE ON hospitais
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comentários
COMMENT ON TABLE hospitais IS 'Tabela para cadastro de hospitais/locais onde o profissional realiza cirurgias';
