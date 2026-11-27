'use strict';

/* ================= Configuração ================= */
const DB_NAME = 'GK Trainer_DB';
const DB_VERSION = 3;
const HEALTH_STORES = ['pain', 'sleep', 'mobility', 'rehab'];
const NUTRITION_STORES = ['intake', 'supplements', 'meals', 'body'];
const DATA_STORES = [...HEALTH_STORES, ...NUTRITION_STORES];
const STORES = ['workouts', 'daily', 'settings', ...DATA_STORES];
/* Stores com um registro por dia; as demais usam "id" */
const DATE_KEYED = ['sleep', 'intake', 'body'];
const keyOf = (store) => DATE_KEYED.includes(store) ? 'date' : 'id';

const PHASES = {
  offseason: { label: 'Fora de Temporada', short: 'Off-season', icon: 'sun',
    tip: 'Período para construir base: força, potência, condicionamento e correção de pontos fracos.' },
  season: { label: 'Temporada', short: 'Temporada', icon: 'trophy',
    tip: 'Priorize desempenho e recuperação: controle a carga (PSE × minutos) perto dos jogos.' },
  injured: { label: 'Com Lesão', short: 'Com Lesão', icon: 'bandage',
    tip: 'Treine apenas o que foi liberado pelo fisioterapeuta ou médico. Registre a dor em cada sessão.' }
};

const TYPES = {
  futsal: { label: 'Futsal', icon: 'goal', legend: 'Foco do treino (um ou mais)',
    focus: ['Cruz / Espacato', 'Pênaltis', 'Saída de bola', 'Jogo com os pés', 'Reflexo'],
    tags: ['pré-jogo', 'com bola', 'individual', 'coletivo'] },
  academia: { label: 'Academia', icon: 'dumbbell', legend: 'Foco do treino (um ou mais)',
    focus: ['Potência de membros inferiores', 'Core', 'Prevenção de ombro', 'Prevenção de adutor'],
    tags: ['força', 'pliometria', 'unilateral', 'mobilidade'] },
  cardio: { label: 'Cardio', icon: 'heart-pulse', legend: 'Tipo de cardio (escolha um)',
    focus: ['HIIT', 'Contínuo'],
    tags: ['corrida', 'bike', 'corda', 'regenerativo'] }
};

const VIEWS = [
  { id: 'dashboard', label: 'Dashboard', short: 'Início', icon: 'layout-dashboard' },
  { id: 'treinos', label: 'Treinos', short: 'Treinos', icon: 'dumbbell' },
  { id: 'jogos', label: 'Jogos & Scout', short: 'Jogos', icon: 'clipboard-list',
    desc: 'Registro de partidas e desempenho do goleiro.',
    modules: ['Ficha da partida', 'Defesas e gols sofridos', 'Mapa de finalizações', 'Estudo de cobradores de pênalti'] },
  { id: 'saude', label: 'Saúde & Lesões', short: 'Saúde', icon: 'heart-pulse' },
  { id: 'nutricao', label: 'Nutrição', short: 'Nutrição', icon: 'apple' },
  { id: 'metas', label: 'Metas & Evolução', short: 'Metas', icon: 'target',
    desc: 'Objetivos, testes físicos e gráficos de progresso.',
    modules: ['Metas por fase', 'Testes de salto e agilidade', 'Gráficos de carga', 'Conquistas'] }
];

const CHECK_ITEMS = [
  { key: 'training', label: 'Treino', icon: 'dumbbell' },
  { key: 'mobility', label: 'Mobilidade', icon: 'person-standing' },
  { key: 'creatine', label: 'Creatina', icon: 'pill' },
  { key: 'water', label: 'Água', icon: 'droplets' }
];

/* ================= Saúde & Lesões ================= */
const HEALTH_TABS = [
  { id: 'dor', label: 'Diário de dor', short: 'Dor', icon: 'activity' },
  { id: 'retorno', label: 'Protocolo de retorno', short: 'Retorno', icon: 'route' },
  { id: 'sono', label: 'Sono e recuperação', short: 'Sono', icon: 'moon' },
  { id: 'testes', label: 'Testes de mobilidade', short: 'Testes', icon: 'ruler' }
];

const BODY_REGIONS = ['Adutor / virilha', 'Quadril', 'Posterior de coxa', 'Quadríceps', 'Joelho', 'Panturrilha',
  'Tornozelo / pé', 'Lombar', 'Pescoço', 'Ombro', 'Cotovelo', 'Punho', 'Mão / dedos', 'Outro'];
const BODY_SIDES = ['Esquerdo', 'Direito', 'Ambos', 'Central'];
const PAIN_MOMENTS = ['Ao acordar', 'Em repouso', 'Durante o treino/jogo', 'Depois do treino/jogo'];

/* Etapas genéricas: servem de roteiro e não substituem o plano do profissional de saúde */
const REHAB_STAGES = [
  { name: 'Proteção e controle da dor', criteria: ['Avaliação com médico ou fisioterapeuta', 'Dor em repouso controlada', 'Inchaço estável ou em queda', 'Atividades do dia a dia sem piora'] },
  { name: 'Mobilidade e força', criteria: ['Amplitude de movimento próxima à do lado saudável', 'Exercícios de força sem dor relevante', 'Equilíbrio em um apoio sem compensar', 'Sem piora no dia seguinte'] },
  { name: 'Corrida e agilidade', criteria: ['Corrida contínua sem dor', 'Aceleração e frenagem', 'Deslocamentos laterais e mudanças de direção', 'Saltos com aterrissagem controlada'] },
  { name: 'Gestos de goleiro', criteria: ['Posição base e deslocamentos no gol', 'Quedas e levantadas', 'Cruz e espacato progressivos', 'Reposição com mãos e pés'] },
  { name: 'Treino com o grupo', criteria: ['Treino coletivo completo', 'Reação a finalizações em intensidade de jogo', 'Sem dor ou inchaço nas 24 h seguintes', 'Confiança para executar todos os gestos'] },
  { name: 'Retorno ao jogo', criteria: ['Liberação do médico ou fisioterapeuta', 'Força e testes comparáveis ao lado saudável', 'Plano de minutos para os primeiros jogos'] }
];

/* better: 'up' = quanto maior, melhor; 'down' = quanto menor, melhor */
const MOBILITY_TESTS = {
  ankle: { label: 'Dorsiflexão do tornozelo', unit: 'cm', sides: true, better: 'up', min: 0, max: 40,
    how: 'Joelho na parede com o calcanhar no chão: maior distância do dedão até a parede.' },
  split: { label: 'Abertura lateral (espacato)', unit: 'cm', sides: false, better: 'down', min: 0, max: 150,
    how: 'Distância do quadril até o chão na maior abertura sem dor. Zero é o espacato completo.' },
  reach: { label: 'Sentar e alcançar', unit: 'cm', sides: false, better: 'up', min: -50, max: 60,
    how: 'Sentado, pernas estendidas: centímetros além (+) ou antes (−) da ponta dos pés.' },
  hip: { label: 'Rotação interna do quadril', unit: '°', sides: true, better: 'up', min: 0, max: 90,
    how: 'Sentado, quadril e joelho a 90°: ângulo alcançado sem tirar o quadril do banco.' },
  shoulder: { label: 'Flexão de ombro', unit: '°', sides: true, better: 'up', min: 0, max: 220,
    how: 'Deitado, lombar apoiada: ângulo do braço elevado acima da cabeça.' }
};

/* ================= Nutrição ================= */
const NUTRITION_TABS = [
  { id: 'agua', label: 'Água', short: 'Água', icon: 'droplets' },
  { id: 'suplementos', label: 'Suplementos', short: 'Suplem.', icon: 'pill' },
  { id: 'refeicoes', label: 'Refeições de jogo', short: 'Refeições', icon: 'utensils' },
  { id: 'corpo', label: 'Histórico corporal', short: 'Corpo', icon: 'scale' }
];
const DEFAULT_WATER_GOAL = 2500; // ml, ajustável na tela
const MEAL_MOMENTS = ['Véspera', 'Café da manhã', '3 a 4 h antes', '1 h antes', 'Intervalo', 'Logo após o jogo', 'Jantar pós-jogo'];
/* Modelo opcional e genérico, para o goleiro editar */
const MEAL_TEMPLATE = [
  { moment: 'Véspera', title: 'Jantar', items: 'Arroz, massa ou batata, uma proteína magra e legumes.' },
  { moment: '3 a 4 h antes', title: 'Refeição principal', items: 'Carboidrato de fácil digestão e proteína magra, com pouca gordura.' },
  { moment: '1 h antes', title: 'Lanche leve', items: 'Fruta ou pão com geleia e água.' },
  { moment: 'Intervalo', title: 'Reposição', items: 'Água ou bebida esportiva em pequenos goles.' },
  { moment: 'Logo após o jogo', title: 'Recuperação', items: 'Proteína e carboidrato, mais líquidos.' }
];
