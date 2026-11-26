'use strict';

const state = {
  workouts: [], daily: {}, phase: 'season',
  matches: [], takers: [],
  view: 'dashboard', type: 'futsal', editingId: null,
  focus: new Set(), tags: [], limit: 20, selectedDay: null, today: ''
};
