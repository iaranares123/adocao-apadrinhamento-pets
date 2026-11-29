import React, { useEffect, useState } from 'react';

const API = 'http://localhost:3001/api';

interface Pet {
  id: number;
  nome: string;
  especie: string;
  idade: number;
  sexo: string;
  porte: string;
  vacinado: boolean;
  castrado: boolean;
  temperamento: string;
  historicoResgate: string;
  fotoUrl: string;
  status: string;
  custoMensal: number;
  arrecadadoMensal: number;
  faltante: number;
  qtdPadrinhos: number;
}

export default function App() {
  const [pets, setPets] = useState<Pet[]>([]);
  const [aba, setAba] = useState<'ADOCAO' | 'APADRINHAMENTO'>('ADOCAO');
  const [tela, setTela] = useState<'CATALOGO' | 'MEUS_PLANOS' | 'ADMIN'>('CATALOGO');
  const [selectedPet, setSelectedPet] = useState<Pet | null>(null);
  const [modalAuth, setModalAuth] = useState(false);
  const [isRegister, setIsRegister] = useState(false);

  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<any>(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const [feedback, setFeedback] = useState<string>('');
  const [meusDados, setMeusDados] = useState<{ planos: any[]; doacoes: any[] }>({ planos: [], doacoes: [] });
  const [relatorios, setRelatorios] = useState<any>(null);

  // Estados de formulários
  const [authForm, setAuthForm] = useState({ nome: '', cpf: '', email: '', senha: '' });
  const [msgAdocao, setMsgAdocao] = useState('');
  const [tipoAcao, setTipoAcao] = useState<'ADOTAR' | 'APADRINHAR' | 'DOAR'>('ADOTAR');
  const [planoTipo, setPlanoTipo] = useState<'Fixo' | 'Personalizado'>('Fixo');
  const [valorPgto, setValorPgto] = useState<number>(50);
  const [formaPgto, setFormaPgto] = useState<'Pix' | 'Cartao' | 'Boleto'>('Pix');

  const [novoPet, setNovoPet] = useState({
    nome: '', especie: 'Cachorro', idade: 1, sexo: 'Macho', porte: 'Médio',
    temperamento: 'Dócil', historicoResgate: '', fotoUrl: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?w=600',
    custoMensal: 250,
  });

  const carregarPets = async () => {
    const res = await fetch(`${API}/pets`);
    setPets(await res.json());
  };

  useEffect(() => {
    carregarPets();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const endpoint = isRegister ? '/auth/register' : '/auth/login';
    const res = await fetch(`${API}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(authForm),
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error);

    if (isRegister) {
      alert('Cadastro realizado! Agora faça login.');
      setIsRegister(false);
    } else {
      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setModalAuth(false);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.clear();
    setTela('CATALOGO');
  };

  // RF08: Exige login apenas ao confirmar ação (adoção, plano ou doação)
  const executarAcaoPet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setModalAuth(true);
      return;
    }

    if (tipoAcao === 'ADOTAR') {
      const res = await fetch(`${API}/adocoes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ petId: selectedPet!.id, mensagem: msgAdocao }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error);
      setFeedback(data.avisoEmail);
    } else if (tipoAcao === 'APADRINHAR') {
      const res = await fetch(`${API}/apadrinhamentos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ petId: selectedPet!.id, tipoPlano: planoTipo, valorMensal: valorPgto, formaPgto }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error);
      setFeedback(`Apadrinhamento ativado! ${data.gatewayStatus}`);
    } else {
      const res = await fetch(`${API}/doacoes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ petId: selectedPet!.id, valor: valorPgto, formaPgto }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error);
      setFeedback(`Doação registrada! ${data.gatewayStatus}`);
    }

    setSelectedPet(null);
    carregarPets();
  };

  const abrirMeusPlanos = async () => {
    const res = await fetch(`${API}/meus-planos`, { headers: { Authorization: `Bearer ${token}` } });
    setMeusDados(await res.json());
    setTela('MEUS_PLANOS');
  };

  const cancelarPlano = async (id: number) => {
    await fetch(`${API}/apadrinhamentos/${id}/cancelar`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    abrirMeusPlanos();
    carregarPets();
  };

  const abrirAdmin = async () => {
    const res = await fetch(`${API}/admin/relatorios`, { headers: { Authorization: `Bearer ${token}` } });
    setRelatorios(await res.json());
    setTela('ADMIN');
  };

  const cadastrarPet = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch(`${API}/admin/pets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(novoPet),
    });
    setFeedback('Novo pet cadastrado com sucesso!');
    carregarPets();
    abrirAdmin();
  };

  const concluirAdocao = async (petId: number) => {
    const res = await fetch(`${API}/admin/pets/${petId}/concluir-adocao`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    setFeedback(`${data.message} Padrinhos notificados: ${data.padrinhosNotificados.length}`);
    carregarPets();
    abrirAdmin();
  };

  const toggleBloqueio = async (userId: number) => {
    await fetch(`${API}/admin/usuarios/${userId}/bloquear`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    abrirAdmin();
  };

  // RF05 e RF06: Filtragem por aba
  const petsFiltrados = pets.filter((p) => {
    if (aba === 'ADOCAO') return p.status === 'Disponível' || p.status === 'Em processo';
    return p.qtdPadrinhos === 0; // Aba Apadrinhamento: pets ainda sem padrinho
  });

  return (
    <div>
      <header>
        <h1>🐾 Patas Felizes — Adoção & Apadrinhamento</h1>
        <nav>
          <button className="secondary" onClick={() => setTela('CATALOGO')}>Catálogo</button>
          {user && user.role === 'CLIENTE' && (
            <button className="secondary" onClick={abrirMeusPlanos}>Área do Padrinho</button>
          )}
          {user && user.role === 'ADMIN' && (
            <button className="secondary" onClick={abrirAdmin}>Painel da ONG</button>
          )}
          {!user ? (
            <button onClick={() => setModalAuth(true)}>Entrar / Cadastrar</button>
          ) : (
            <button className="danger" onClick={logout}>Sair ({user.nome.split(' ')[0]})</button>
          )}
        </nav>
      </header>

      <div className="container">
        {feedback && <div className="alert">{feedback}</div>}

        {tela === 'CATALOGO' && (
          <>
            <div className="tabs">
              <button className={aba === 'ADOCAO' ? 'active-tab' : 'secondary'} onClick={() => setAba('ADOCAO')}>
                Aba Adoção (Disponíveis e Em Processo)
              </button>
              <button className={aba === 'APADRINHAMENTO' ? 'active-tab' : 'secondary'} onClick={() => setAba('APADRINHAMENTO')}>
                Aba Apadrinhamento (Ainda sem Padrinho)
              </button>
            </div>

            <div className="grid">
              {petsFiltrados.map((pet) => {
                const pct = Math.min(100, Math.round((pet.arrecadadoMensal / pet.custoMensal) * 100));
                return (
                  <div className="card" key={pet.id}>
                    <div className="img-wrapper">
                      <img src={pet.fotoUrl} alt={pet.nome} />
                      <span className="status-badge">{pet.status}</span>
                    </div>
                    <div className="card-body">
                      <div>
                        <h3>{pet.nome} ({pet.especie})</h3>
                        <p style={{ fontSize: '0.9rem', color: '#555' }}>
                          {pet.porte} • {pet.idade} ano(s) • {pet.temperamento}
                        </p>
                        <p style={{ fontSize: '0.85rem' }}>
                          Custo mensal: <strong>R$ {pet.custoMensal.toFixed(2)}</strong><br />
                          Falta arrecadar: <strong>R$ {pet.faltante.toFixed(2)}</strong> ({pet.qtdPadrinhos} padrinho(s))
                        </p>
                        <div className="progress-bar">
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <button onClick={() => { setSelectedPet(pet); setTipoAcao('ADOTAR'); }}>
                        Ver Detalhes / Ajudar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tela === 'MEUS_PLANOS' && (
          <div>
            <h2>Área do Padrinho e Histórico (RF17)</h2>
            <table>
              <thead>
                <tr><th>Pet</th><th>Plano</th><th>Valor Mensal</th><th>Pagamento</th><th>Status</th><th>Ação</th></tr>
              </thead>
              <tbody>
                {meusDados.planos.map((p) => (
                  <tr key={p.id}>
                    <td>{p.pet.nome}</td>
                    <td>{p.tipoPlano}</td>
                    <td>R$ {p.valorMensal.toFixed(2)}</td>
                    <td>{p.formaPgto}</td>
                    <td>{p.ativo ? 'Ativo' : 'Cancelado'}</td>
                    <td>
                      {p.ativo && (
                        <button className="danger" onClick={() => cancelarPlano(p.id)}>Cancelar Plano</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tela === 'ADMIN' && relatorios && (
          <div>
            <h2>Painel Administrativo da ONG (RF01, RF10, RF16, RF18)</h2>

            <h3>1. Cadastrar Novo Pet (RF01)</h3>
            <form onSubmit={cadastrarPet} style={{ background: '#fff', padding: '1rem', borderRadius: 8, marginBottom: '1.5rem' }}>
              <input placeholder="Nome do Pet" required value={novoPet.nome} onChange={(e) => setNovoPet({ ...novoPet, nome: e.target.value })} />
              <select value={novoPet.especie} onChange={(e) => setNovoPet({ ...novoPet, especie: e.target.value })}>
                <option>Cachorro</option><option>Gato</option>
              </select>
              <input type="number" placeholder="Idade (anos)" value={novoPet.idade} onChange={(e) => setNovoPet({ ...novoPet, idade: Number(e.target.value) })} />
              <input placeholder="Temperamento (ex: Dócil, Com medo)" value={novoPet.temperamento} onChange={(e) => setNovoPet({ ...novoPet, temperamento: e.target.value })} />
              <input type="number" placeholder="Custo Mensal (R$)" value={novoPet.custoMensal} onChange={(e) => setNovoPet({ ...novoPet, custoMensal: Number(e.target.value) })} />
              <textarea placeholder="Histórico do resgate" required value={novoPet.historicoResgate} onChange={(e) => setNovoPet({ ...novoPet, historicoResgate: e.target.value })} />
              <button type="submit">Salvar Pet no Catálogo</button>
            </form>

            <h3>2. Pets Ativos e Conclusão de Adoção (RF16)</h3>
            <table>
              <thead><tr><th>Pet</th><th>Status</th><th>Arrecadado / Meta</th><th>Ação</th></tr></thead>
              <tbody>
                {pets.map((p) => (
                  <tr key={p.id}>
                    <td>{p.nome}</td>
                    <td>{p.status}</td>
                    <td>R$ {p.arrecadadoMensal.toFixed(2)} / R$ {p.custoMensal.toFixed(2)}</td>
                    <td>
                      <button onClick={() => concluirAdocao(p.id)}>Concluir Adoção e Notificar Padrinhos</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h3>3. Gerenciar Usuários / Bloqueio (RF10)</h3>
            <table>
              <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Status</th><th>Ação</th></tr></thead>
              <tbody>
                {relatorios.usuarios.map((u: any) => (
                  <tr key={u.id}>
                    <td>{u.nome}</td>
                    <td>{u.email}</td>
                    <td>{u.role}</td>
                    <td>{u.bloqueado ? 'BLOQUEADO' : 'Ativo'}</td>
                    <td>
                      {u.role !== 'ADMIN' && (
                        <button className="danger" onClick={() => toggleBloqueio(u.id)}>
                          {u.bloqueado ? 'Desbloquear' : 'Bloquear Usuário'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <h3>4. Relatório de Interessados em Adoção e Arrecadação (RF18)</h3>
            <p>
              <strong>Total de solicitações de adoção:</strong> {relatorios.solicitacoes.length} |{' '}
              <strong>Apadrinhamentos registrados:</strong> {relatorios.apadrinhamentos.length} |{' '}
              <strong>Doações pontuais:</strong> {relatorios.doacoes.length}
            </p>
          </div>
        )}
      </div>

      {/* MODAL DE DETALHES DO PET (RF04, RF09, RF11, RF12, RF13) */}
      {selectedPet && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>{selectedPet.nome} — {selectedPet.status}</h2>
            <p>
              <strong>Espécie:</strong> {selectedPet.especie} | <strong>Sexo:</strong> {selectedPet.sexo} |{' '}
              <strong>Porte:</strong> {selectedPet.porte} | <strong>Idade:</strong> {selectedPet.idade} ano(s)
            </p>
            <p>
              <strong>Vacinado:</strong> {selectedPet.vacinado ? 'Sim' : 'Não'} |{' '}
              <strong>Castrado:</strong> {selectedPet.castrado ? 'Sim' : 'Não'} |{' '}
              <strong>Temperamento:</strong> {selectedPet.temperamento}
            </p>
            <p><strong>Histórico do Resgate:</strong> {selectedPet.historicoResgate}</p>

            <hr />
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
              <button className={tipoAcao === 'ADOTAR' ? 'active-tab' : 'secondary'} onClick={() => setTipoAcao('ADOTAR')}>Quero Adotar</button>
              <button className={tipoAcao === 'APADRINHAR' ? 'active-tab' : 'secondary'} onClick={() => setTipoAcao('APADRINHAR')}>Apadrinhar (Mensal)</button>
              <button className={tipoAcao === 'DOAR' ? 'active-tab' : 'secondary'} onClick={() => setTipoAcao('DOAR')}>Doação Pontual</button>
            </div>

            <form onSubmit={executarAcaoPet}>
              {tipoAcao === 'ADOTAR' && (
                <>
                  <label>Por que deseja adotar {selectedPet.nome}? (Processo gratuito)</label>
                  <textarea required placeholder="Conte sobre sua rotina e residência..." value={msgAdocao} onChange={(e) => setMsgAdocao(e.target.value)} />
                </>
              )}

              {tipoAcao === 'APADRINHAR' && (
                <>
                  <label>Tipo de Plano:</label>
                  <select value={planoTipo} onChange={(e) => {
                    const val = e.target.value as 'Fixo' | 'Personalizado';
                    setPlanoTipo(val);
                    if (val === 'Fixo') setValorPgto(50);
                  }}>
                    <option value="Fixo">Plano Fixo (R$ 50,00/mês)</option>
                    <option value="Personalizado">Valor Mensal Personalizado</option>
                  </select>
                  {planoTipo === 'Personalizado' && (
                    <input type="number" min={10} value={valorPgto} onChange={(e) => setValorPgto(Number(e.target.value))} />
                  )}
                </>
              )}

              {tipoAcao === 'DOAR' && (
                <>
                  <label>Valor da Doação Pontual (R$):</label>
                  <input type="number" min={5} value={valorPgto} onChange={(e) => setValorPgto(Number(e.target.value))} />
                </>
              )}

              {tipoAcao !== 'ADOTAR' && (
                <>
                  <label>Forma de Pagamento:</label>
                  <select value={formaPgto} onChange={(e) => setFormaPgto(e.target.value as any)}>
                    <option value="Pix">Pix</option>
                    <option value="Cartao">Cartão de Crédito</option>
                    <option value="Boleto">Boleto Bancário</option>
                  </select>
                </>
              )}

              <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
                <button type="button" className="secondary" onClick={() => setSelectedPet(null)}>Fechar</button>
                <button type="submit">{token ? 'Confirmar' : 'Fazer Login para Continuar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE LOGIN / CADASTRO (RF07) */}
      {modalAuth && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>{isRegister ? 'Criar Conta' : 'Entrar no Sistema'}</h2>
            <form onSubmit={handleAuth}>
              {isRegister && (
                <>
                  <input placeholder="Nome Completo" required value={authForm.nome} onChange={(e) => setAuthForm({ ...authForm, nome: e.target.value })} />
                  <input placeholder="CPF" required value={authForm.cpf} onChange={(e) => setAuthForm({ ...authForm, cpf: e.target.value })} />
                </>
              )}
              <input type="email" placeholder="E-mail" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
              <input type="password" placeholder="Senha" required value={authForm.senha} onChange={(e) => setAuthForm({ ...authForm, senha: e.target.value })} />
              <button type="submit" style={{ width: '100%' }}>{isRegister ? 'Cadastrar' : 'Entrar'}</button>
            </form>
            <p style={{ fontSize: '0.85rem', marginTop: '0.8rem' }}>
              <a href="#toggle" onClick={(e) => { e.preventDefault(); setIsRegister(!isRegister); }}>
                {isRegister ? 'Já tenho conta (Fazer login)' : 'Não tem conta? Cadastre-se'}
              </a>
              <br /><small>Admin padrão: <code>admin@ong.org</code> / <code>admin123</code></small>
            </p>
            <button className="secondary" onClick={() => setModalAuth(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}