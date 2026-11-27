'use strict';

const state = {
  workouts: [], daily: {}, phase: 'season',
  view: 'dashboard', type: 'futsal', editingId: null,
  focus: new Set(), tags: [], limit: 20, selectedDay: null, today: '',
  matches: [], takers: [],
  pain: [], sleep: {}, mobility: [], rehab: [],
  healthTab: 'dor', painEditingId: null, painLimit: 10, sleepLimit: 7, testLimit: 10,
  intake: {}, supplements: [], meals: [], body: {}, waterGoal: 2500,
  nutritionTab: 'agua', suppEditingId: null, mealEditingId: null, bodyLimit: 10
};
