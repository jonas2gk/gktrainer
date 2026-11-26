'use strict';

/* ================= Configuração ================= */
const DB_NAME = 'GK Trainer_DB';
const DB_VERSION = 1;
const STORES = ['workouts', 'daily', 'settings'];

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
  { id: 'saude', label: 'Saúde & Lesões', short: 'Saúde', icon: 'heart-pulse',
    desc: 'Acompanhamento físico, dor e retorno ao jogo.',
    modules: ['Diário de dor', 'Protocolo de retorno', 'Sono e recuperação', 'Testes de mobilidade'] },
  { id: 'nutricao', label: 'Nutrição', short: 'Nutrição', icon: 'apple',
    desc: 'Hidratação, suplementação e rotina alimentar.',
    modules: ['Controle de água', 'Suplementos', 'Refeições de dia de jogo', 'Histórico corporal'] },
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
