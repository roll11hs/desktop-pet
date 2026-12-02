const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULTS = () => ({
  tasks: [],
  notes: [],
  water: { date: '', count: 0, goal: 8 },
  focus: { mode: 'focus', session: 1, running: false, total: 1500, remaining: 1500, endsAt: 0 },
  settings: {
    autoStart: true, greetOnStart: true, remindWater: true, remindFocus: true, remindStretch: true, waterIntervalMin: 60, stretchIntervalMin: 30, waterFromHour: 8, waterToHour: 21,
    userName: '', character: 'melody', petNames: { melody: 'Mpuy', trex: 'Rexy', dragon: 'Draco', phoenix: 'Feni', wolf: 'Lupo', robot: 'Bolt' }, theme: 'dark', bg: 'default', stickyOnTop: true, autoUpdateCheck: true, lastVersion: '', city: 'jakarta', shortcutsOn: true, accessories: {}, eventLeadMin: 10, companions: [], mainHidden: false,
    prayers: { subuh: true, dzuhur: true, ashar: true, maghrib: true, isya: true }
  },
  lastPrayerRemind: {},
  lastGreeting: 0,
  events: [],
  expenses: [],
  xp: { total: 0, streak: { last: '', days: 0 }, day: { key: '', water: 0, tasks: 0, stretch: 0, prayers: {} } }
});

class Store {
  constructor() {
    this.file = path.join(app.getPath('userData'), 'mpuy-data.json');
    this.data = DEFAULTS();
    try {
      let raw;
      try { raw = fs.readFileSync(this.file, 'utf8'); }
      catch (_) { raw = fs.readFileSync(path.join(app.getPath('userData'), 'mbul-data.json'), 'utf8'); }   // data versi lama
      const j = JSON.parse(raw.replace(/^﻿/, ''));   // toleran terhadap BOM (file disunting lewat Notepad/PowerShell)
      const d = DEFAULTS();
      for (const k of Object.keys(d)) {
        if (j[k] === undefined) continue;
        this.data[k] = (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) ? { ...d[k], ...j[k] } : j[k];
      }
    } catch (_) { /* file belum ada / rusak: pakai default */ }
  }
  save() {
    clearTimeout(this._t);
    this._t = setTimeout(() => this.flush(), 300);
  }
  flush() {
    clearTimeout(this._t);
    try { fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2)); } catch (e) { console.error(e); }
  }
}
module.exports = { Store };
