'use strict';

const state = {
  workouts: [], daily: {}, phase: 'season',
  view: 'dashboard', type: 'futsal', editingId: null,
  focus: new Set(), tags: [], limit: 20, selectedDay: null, today: '',
  pain: [], sleep: {}, mobility: [], rehab: [],
  healthTab: 'dor', painEditingId: null, painLimit: 10, sleepLimit: 7, testLimit: 10
};
