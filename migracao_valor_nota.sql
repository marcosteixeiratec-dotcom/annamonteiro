-- ============================================================
-- MIGRAÇÃO: Adicionar campo valor_nota à tabela notas_cirurgicas
-- Data: 27/03/2026
-- ============================================================

-- Adicionar coluna valor_nota na tabela notas_cirurgicas
ALTER TABLE notas_cirurgicas 
ADD COLUMN IF NOT EXISTS valor_nota DECIMAL(10, 2);

-- Criar índice para consultas por valor (útil para relatórios financeiros)
CREATE INDEX IF NOT EXISTS idx_notas_valor ON notas_cirurgicas(valor_nota);

-- Comentário na coluna para documentação
COMMENT ON COLUMN notas_cirurgicas.valor_nota IS 'Valor monetário da nota cirúrgica (em R$)';

-- Verificar se a coluna foi criada corretamente
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'notas_cirurgicas' 
AND column_name = 'valor_nota';
