import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

const app = express();
const prisma = new PrismaClient();
const JWT_SECRET = 'unifei-ecot11a-secret-key-2026';

app.use(cors());
app.use(express.json());

interface AuthRequest extends Request {
  user?: { id: number; role: string; email: string };
}

// Middleware de autenticação e verificação de bloqueio (RF07, RF10)
const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Token não fornecido.' });

  const [, token] = authHeader.split(' ');
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: number; role: string; email: string };
    const usuario = await prisma.usuario.findUnique({ where: { id: decoded.id } });
    if (!usuario || usuario.bloqueado) {
      return res.status(403).json({ error: 'Usuário bloqueado ou inexistente.' });
    }
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido.' });
  }
};

// Seed inicial (cria Admin padrão e pets iniciais se banco estiver vazio)
async function seed() {
  const adminExists = await prisma.usuario.findUnique({ where: { email: 'admin@ong.org' } });
  if (!adminExists) {
    const hash = await bcrypt.hash('admin123', 10);
    await prisma.usuario.create({
      data: {
        nome: 'Equipe ONG Patas Felizes',
        cpf: '00000000000',
        email: 'admin@ong.org',
        senhaHash: hash,
        role: 'ADMIN',
      },
    });
  }

  const petsCount = await prisma.pet.count();
  if (petsCount === 0) {
    await prisma.pet.createMany({
      data: [
        {
          nome: 'Thor',
          especie: 'Cachorro',
          idade: 3,
          sexo: 'Macho',
          porte: 'Médio',
          vacinado: true,
          castrado: true,
          temperamento: 'Dócil',
          historicoResgate: 'Resgatado próximo à rodovia, muito carinhoso e adora passear.',
          fotoUrl: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=600',
          status: 'Disponível',
          custoMensal: 300.0,
        },
        {
          nome: 'Luna',
          especie: 'Gato',
          idade: 2,
          sexo: 'Fêmea',
          porte: 'Pequeno',
          vacinado: true,
          castrado: true,
          temperamento: 'Em ressocialização',
          historicoResgate: 'Encontrada em terreno baldio; precisa de ração especial renal.',
          fotoUrl: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600',
          status: 'Disponível',
          custoMensal: 220.0,
        },
        {
          nome: 'Bob',
          especie: 'Cachorro',
          idade: 5,
          sexo: 'Macho',
          porte: 'Grande',
          vacinado: true,
          castrado: true,
          temperamento: 'Dócil',
          historicoResgate: 'Idoso tranquilo que aguarda um lar ou padrinhos para medicamentos.',
          fotoUrl: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=600',
          status: 'Em processo',
          custoMensal: 450.0,
        },
      ],
    });
  }
}

// --- ROTAS DE AUTENTICAÇÃO (RF07, RF10) ---
app.post('/api/auth/register', async (req: Request, res: Response) => {
  const { nome, cpf, email, senha } = req.body;
  try {
    const senhaHash = await bcrypt.hash(senha, 10);
    const user = await prisma.usuario.create({
      data: { nome, cpf, email, senhaHash, role: 'CLIENTE' },
    });
    res.status(201).json({ id: user.id, nome: user.nome, email: user.email });
  } catch {
    res.status(400).json({ error: 'E-mail ou CPF já cadastrado.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  const { email, senha } = req.body;
  const user = await prisma.usuario.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: 'Credenciais inválidas.' });
  if (user.bloqueado) return res.status(403).json({ error: 'Conta bloqueada pela administração da ONG.' });

  const valid = await bcrypt.compare(senha, user.senhaHash);
  if (!valid) return res.status(401).json({ error: 'Credenciais inválidas.' });

  const token = jwt.sign({ id: user.id, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: '1d' });
  res.json({ token, user: { id: user.id, nome: user.nome, email: user.email, role: user.role } });
});

// --- ROTAS PÚBLICAS DE CATÁLOGO (RF03, RF04, RF05, RF06, RF15) ---
app.get('/api/pets', async (_req: Request, res: Response) => {
  const pets = await prisma.pet.findMany({
    where: { status: { not: 'Adotado' } }, // RF16: Adotados são removidos do catálogo público
    include: {
      apadrinhamentos: { where: { ativo: true } },
      doacoes: true,
    },
  });

  const formatted = pets.map((p) => {
    const arrecadadoMensal = p.apadrinhamentos.reduce((acc, a) => acc + a.valorMensal, 0);
    const totalDoacoes = p.doacoes.reduce((acc, d) => acc + d.valor, 0);
    const faltante = Math.max(0, p.custoMensal - arrecadadoMensal);
    return {
      ...p,
      arrecadadoMensal,
      totalDoacoes,
      faltante,
      qtdPadrinhos: p.apadrinhamentos.length,
    };
  });

  res.json(formatted);
});

// --- MANIFESTAÇÃO DE INTERESSE EM ADOÇÃO (RF09) ---
app.post('/api/adocoes', authMiddleware, async (req: AuthRequest, res: Response) => {
  const { petId, mensagem } = req.body;
  const solicitacao = await prisma.solicitacaoAdocao.create({
    data: {
      petId: Number(petId),
      usuarioId: req.user!.id,
      mensagem: mensagem || 'Tenho interesse em adotar este pet.',
    },
  });

  // Máquina de estados (Seção 6.4): muda status para 'Em processo'
  await prisma.pet.update({
    where: { id: Number(petId) },
    data: { status: 'Em processo' },
  });

  // Simulação de disparo de e-mail automático (RF09)
  console.log(`[E-MAIL AUTOMÁTICO] Enviado para ${req.user!.email}: Próximos passos para triagem e visita ao abrigo.`);

  res.status(201).json({
    solicitacao,
    avisoEmail: `E-mail automático com instruções de seleção e visita enviado para ${req.user!.email}.`,
  });
});

// --- APADRINHAMENTO E DOAÇÕES (RF11, RF12, RF13, RF14, RF15) ---
app.post('/api/apadrinhamentos', authMiddleware, async (req: AuthRequest, res: Response) => {
  const { petId, tipoPlano, valorMensal, formaPgto } = req.body;
  const apad = await prisma.apadrinhamento.create({
    data: {
      petId: Number(petId),
      usuarioId: req.user!.id,
      tipoPlano,
      valorMensal: Number(valorMensal),
      formaPgto,
    },
  });

  // Máquina de estados (Seção 6.4): se estava Disponível, vira Apadrinhado
  const pet = await prisma.pet.findUnique({ where: { id: Number(petId) } });
  if (pet && pet.status === 'Disponível') {
    await prisma.pet.update({ where: { id: pet.id }, data: { status: 'Apadrinhado' } });
  }

  res.status(201).json({
    apadrinhamento: apad,
    gatewayStatus: `Pagamento via ${formaPgto} confirmado no ambiente Sandbox.`,
  });
});

app.post('/api/doacoes', authMiddleware, async (req: AuthRequest, res: Response) => {
  const { petId, valor, formaPgto } = req.body;
  const doacao = await prisma.doacao.create({
    data: {
      petId: Number(petId),
      usuarioId: req.user!.id,
      valor: Number(valor),
      formaPgto,
    },
  });

  res.status(201).json({
    doacao,
    gatewayStatus: `Doação pontual via ${formaPgto} confirmada no ambiente Sandbox.`,
  });
});

// --- ÁREA DO PADRINHO (RF17) ---
app.get('/api/meus-planos', authMiddleware, async (req: AuthRequest, res: Response) => {
  const planos = await prisma.apadrinhamento.findMany({
    where: { usuarioId: req.user!.id },
    include: { pet: true },
  });
  const doacoes = await prisma.doacao.findMany({
    where: { usuarioId: req.user!.id },
    include: { pet: true },
  });
  res.json({ planos, doacoes });
});

app.patch('/api/apadrinhamentos/:id/cancelar', authMiddleware, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const apad = await prisma.apadrinhamento.update({
    where: { id },
    data: { ativo: false },
  });

  // Máquina de estados (Seção 6.4): se último padrinho cancelou, volta para Disponível
  const ativosRestantes = await prisma.apadrinhamento.count({
    where: { petId: apad.petId, ativo: true },
  });
  if (ativosRestantes === 0) {
    await prisma.pet.update({ where: { id: apad.petId }, data: { status: 'Disponível' } });
  }

  res.json({ message: 'Apadrinhamento cancelado com sucesso.' });
});

// --- ROTAS ADMINISTRATIVAS DA ONG (RF01, RF02, RF10, RF16, RF18) ---
app.post('/api/admin/pets', authMiddleware, async (req: AuthRequest, res: Response) => {
  if (req.user?.role !== 'ADMIN') return res.status(403).json({ error: 'Acesso restrito à ONG.' });
  const pet = await prisma.pet.create({ data: { ...req.body, idade: Number(req.body.idade), custoMensal: Number(req.body.custoMensal) } });
  res.status(201).json(pet);
});

app.patch('/api/admin/pets/:id/concluir-adocao', authMiddleware, async (req: AuthRequest, res: Response) => {
  if (req.user?.role !== 'ADMIN') return res.status(403).json({ error: 'Acesso restrito à ONG.' });
  const id = Number(req.params.id);

  // Busca padrinhos ativos antes de remover o pet (RF16)
  const padrinhos = await prisma.apadrinhamento.findMany({
    where: { petId: id, ativo: true },
    include: { usuario: true },
  });

  await prisma.pet.update({ where: { id }, data: { status: 'Adotado' } });
  await prisma.apadrinhamento.updateMany({ where: { petId: id }, data: { ativo: false } });

  padrinhos.forEach((p) => {
    console.log(`[E-MAIL RF16] Enviado para ${p.usuario.email}: O pet que você apadrinhava foi adotado! Conheça outros animais no site.`);
  });

  res.json({
    message: 'Adoção concluída! Pet removido do catálogo público.',
    padrinhosNotificados: padrinhos.map((p) => p.usuario.email),
  });
});

app.patch('/api/admin/usuarios/:id/bloquear', authMiddleware, async (req: AuthRequest, res: Response) => {
  if (req.user?.role !== 'ADMIN') return res.status(403).json({ error: 'Acesso restrito à ONG.' });
  const id = Number(req.params.id);
  const user = await prisma.usuario.findUnique({ where: { id } });
  const updated = await prisma.usuario.update({
    where: { id },
    data: { bloqueado: !user?.bloqueado },
  });
  res.json(updated);
});

app.get('/api/admin/relatorios', authMiddleware, async (req: AuthRequest, res: Response) => {
  if (req.user?.role !== 'ADMIN') return res.status(403).json({ error: 'Acesso restrito à ONG.' });
  const usuarios = await prisma.usuario.findMany({ select: { id: true, nome: true, email: true, role: true, bloqueado: true } });
  const solicitacoes = await prisma.solicitacaoAdocao.findMany({ include: { usuario: true, pet: true } });
  const apadrinhamentos = await prisma.apadrinhamento.findMany({ include: { usuario: true, pet: true } });
  const doacoes = await prisma.doacao.findMany({ include: { usuario: true, pet: true } });
  res.json({ usuarios, solicitacoes, apadrinhamentos, doacoes });
});

seed().then(() => {
  app.listen(3001, () => {
    console.log('API rodando em http://localhost:3001');
  });
});