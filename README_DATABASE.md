# Configuração do Banco de Dados - SurgiNote

## Passos para Configurar no Supabase

### 1. Acesse o Dashboard do Supabase
- URL: https://ryyuxphxxelvbsewcgbt.supabase.co
- Faça login com suas credenciais

### 2. Execute o Script SQL
1. No menu lateral, clique em **"SQL Editor"**
2. Clique em **"New query"**
3. Copie e cole todo o conteúdo do arquivo `database.sql`
4. Clique em **"Run"** para executar

### 3. Verifique se a Tabela foi Criada
1. Vá em **"Table Editor"** no menu lateral
2. Você deve ver a tabela `notas_cirurgicas` listada
3. Clique nela para ver a estrutura das colunas

### 4. Configurar Autenticação (se ainda não feito)
1. Vá em **"Authentication"** → **"Providers"**
2. Ative o provider **"Email"**
3. Configure conforme necessário (confirmação de email, etc.)

### 5. Criar Usuário de Teste (opcional)
1. Vá em **"Authentication"** → **"Users"**
2. Clique em **"Add user"**
3. Escolha "Create new user"
4. Preencha email e senha
5. O usuário será criado e poderá fazer login

## Estrutura da Tabela

A tabela `notas_cirurgicas` contém os seguintes campos:

### Identificação
- `id` - UUID único da nota (automático)
- `user_id` - UUID do usuário que criou (automático)

### Dados do Paciente
- `paciente_nome` - Nome completo (obrigatório)
- `prontuario` - Número do prontuário (obrigatório)
- `data_nascimento` - Data de nascimento
- `sexo` - M (Masculino) ou F (Feminino)

### Dados do Procedimento
- `data_cirurgia` - Data da cirurgia (obrigatório)
- `hora_inicio` - Hora de início
- `hora_fim` - Hora de término
- `cirurgiao` - Nome do cirurgião (obrigatório)
- `auxiliar` - Cirurgião auxiliar
- `procedimento` - Descrição do procedimento (obrigatório)

### Nota Cirúrgica
- `diagnostico` - Diagnóstico pré-operatório (obrigatório)
- `descricao_cirurgia` - Descrição detalhada (obrigatório)
- `complicacoes` - Intercorrências/complicações
- `pos_operatorio` - Cuidados pós-operatórios (obrigatório)

### Equipe e Anestesia
- `anestesista` - Nome do anestesista
- `tipo_anestesia` - geral, local, regional, sedação
- `instrumentador` - Nome do instrumentador
- `circulante` - Nome do circulante

### Timestamps
- `created_at` - Data/hora de criação (automático)
- `updated_at` - Data/hora da última atualização (automático)

## Segurança (RLS)

O banco está configurado com **Row Level Security (RLS)**:
- Cada usuário só pode ver, editar e excluir suas próprias notas
- Os dados estão isolados entre usuários diferentes
- O `user_id` é preenchido automaticamente com o ID do usuário logado

## Atualizar notas.js (opcional)

Se quiser salvar o `user_id` automaticamente, atualize o arquivo `notas.js` 
na função `salvarNota()` para incluir o user_id:

```javascript
const { data: { user } } = await this.supabase.auth.getUser();
const dados = {
    user_id: user.id,  // Adicione esta linha
    paciente_nome: formData.get('pacienteNome'),
    // ... resto dos dados
};
```

## Testando a Conexão

1. Abra o `index.html` no navegador
2. Faça login com um usuário cadastrado
3. Vá para "Cadastro de Notas"
4. Preencha e salve uma nota
5. Verifique se aparece na lista abaixo

## Solução de Problemas

### Erro: "relation 'notas_cirurgicas' does not exist"
- A tabela ainda não foi criada. Execute o script SQL no passo 2.

### Erro: "new row violates row-level security policy"
- O usuário não está autenticado ou o RLS está mal configurado.
- Verifique se o usuário está logado no `index.html`.

### Erro: "column 'user_id' violates not-null constraint"
- Adicione o `user_id` nos dados antes de salvar (veja seção "Atualizar notas.js" acima).

### Dados não aparecem na lista
- Verifique o console do navegador (F12) por erros
- Certifique-se de que o usuário logado é o mesmo que criou as notas

## Suporte

- Documentação Supabase: https://supabase.com/docs
- Dashboard: https://ryyuxphxxelvbsewcgbt.supabase.co
