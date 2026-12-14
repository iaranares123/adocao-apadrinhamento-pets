# 🐾 Site de Adoção e Apadrinhamento de Pets

**Disciplina:** ECOT11A - Laboratório de Engenharia de Software I (UNIFEI)
**Autora:** Iara de Carvalho Nares (Matrícula: 2024003861)

## 📋 Descrição do Projeto
Plataforma web desenvolvida para uma ONG de proteção animal com o objetivo de centralizar:
- **Catálogo Público:** divulgação dos animais resgatados com status visível na foto (*Disponível*, *Em processo*, *Apadrinhado*) e abas separadas para **Adoção** e **Apadrinhamento**.
- **Processo de Adoção:** manifestação gratuita de interesse, com aviso automático (simulado) de próximos passos por e-mail.
- **Apadrinhamento e Doações:** planos mensais (fixo ou personalizado) e doações pontuais via Pix, cartão ou boleto (pagamento simulado em Sandbox), com barra de meta mensal de cada animal.
- **Gestão Administrativa:** cadastro de pets, conclusão de adoções (remoção do catálogo e aviso aos padrinhos), bloqueio de usuários e relatório consolidado.

## 🛠️ Tecnologias Utilizadas
- **Front-end:** React 18, TypeScript e Vite
- **Back-end:** Node.js, Express, TypeScript, JWT e bcryptjs
- **Banco de Dados:** SQLite com Prisma ORM

## 🚀 Como Executar Localmente

### Pré-requisitos
- [Node.js](https://nodejs.org/) 18 ou superior (inclui o npm) e Git
- Portas **3001** (API) e **5173** (site) livres

### 1. Clonar o repositório
```bash
git clone https://github.com/iaranares123/adocao-apadrinhamento-pets.git
cd adocao-apadrinhamento-pets
```

### 2. Back-end (terminal 1)
```bash
cd backend
npm install
npm run prisma:push   # cria o banco SQLite e gera o cliente do Prisma
npm run dev           # API em http://localhost:3001
```
Na primeira execução são criados automaticamente o administrador padrão e três pets de exemplo (Thor, Luna e Bob).
Mantenha este terminal aberto: os e-mails simulados aparecem nele (`[E-MAIL AUTOMÁTICO]` e `[E-MAIL RF16]`).

### 3. Front-end (terminal 2)
```bash
cd frontend
npm install
npm run dev
```
Acesse **http://localhost:5173**.

### 🔑 Acesso
| Perfil | E-mail | Senha |
|---|---|---|
| Administrador (ONG) | `admin@ong.org` | `admin123` |
| Cliente | crie uma conta em **Entrar / Cadastrar** | — |

### 🔄 Recomeçar do zero
Encerre o back-end, apague `backend/prisma/dev.db` e rode novamente `npm run prisma:push` e `npm run dev`.

## ✅ Roteiro rápido de verificação
1. Sem login, abra o catálogo e alterne entre as abas **Adoção** e **Apadrinhamento**.
2. Clique em **Ver Detalhes / Ajudar** em um pet e escolha **Apadrinhar**: o login só é pedido ao confirmar.
3. Crie uma conta, entre e apadrinhe um pet (plano fixo ou personalizado), faça uma doação pontual e envie um interesse em adoção.
4. Em **Área do Padrinho**, veja e cancele um plano.
5. Entre como administrador, abra o **Painel da ONG**: cadastre um pet, conclua uma adoção (o pet sai do catálogo) e bloqueie um usuário.

O roteiro completo, com os resultados esperados, está no Apêndice A do Documento de Software.

## ⚠️ Limitações do MVP
Pagamentos e e-mails são simulados; recuperação de senha, edição/remoção de pets e cobrança recorrente estão previstas para as próximas versões.
