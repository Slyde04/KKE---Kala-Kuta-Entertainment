/* ============================================================
   KKE — Kala Kuta Entertainment  ::  Shared Core Engine
   ------------------------------------------------------------
   Loaded by every page as a classic <script> (works via file://).
   Exposes a single global: window.KKE
   Depends on the global three.js build (window.THREE).
   ============================================================ */

(function (global) {
  'use strict';
  var THREE = global.THREE;
  if (!THREE) { console.error('KKE: three.js global build not found before kke-core.js'); return; }

  /* ---------------- Constants ---------------- */
  var RING_HALF = 6;
  var RING_FLOOR_Y = 0.8;
  var WALK_SPEED = 3.5, SPRINT_SPEED = 6.2, OUTSIDE_SPEED = 1.8;
  var PUNCH_DURATION = 0.5, PUNCH_RANGE = 1.9, PUNCH_DAMAGE = 12;
  var GRAPPLE_RANGE = 2.1, HITSTUN_DURATION = 0.75;
  var FINISHER_DAMAGE = 45, REVERSAL_WINDOW = 0.3, GRAPPLE_HOLD_TIME = 1.15;
  var ARENA_LIMIT = 26, KNOCKDOWN_DAMAGE_THRESHOLD = 25;
  var DOWNED_DURATION = 3.6, POST_HEIGHT = 3.4, CORNER_CLIMB_DURATION = 0.8, CORNER_INTERACT_RADIUS = 1.6;
  var DIVE_DURATION = 0.7, DIVE_DAMAGE = 35, DIVE_HIT_RANGE = 2.3, MISSED_DIVE_DURATION = 1.4, ENTERING_DURATION = 0.8;
  var PIN_DURATION = 4.0, FAINT_DURATION = 6.2;
  var ROPE_CLIMB_DURATION = 0.75, ROPE_JUMP_DURATION = 0.45, ROPE_INTERACT_DIST = 1.5;
  var CONTROLS_FADE_DELAY = 8, WEAPON_PICKUP_RANGE = 2.0, TABLE_SLAM_RANGE = 2.5;
  var DIVE_TABLE_CRASH_RANGE = 2.0, TABLE_RESPAWN_DELAY = 5.0;
  var STICK_DEADZONE = 0.28;
  var COMBAT_START_P1 = { x: -3, z: 0, facing: Math.PI / 2 };
  var COMBAT_START_P2 = { x: 3, z: 0, facing: -Math.PI / 2 };
  /* Generic 4-corner spread used ONLY for triple threat / fatal 4-way (3-4
     fighters, free-for-all). Standard/table/inferno matches never touch this
     — they keep using COMBAT_START_P1/P2 exactly as before. */
  var COMBAT_START_MULTI = [
    { x: -2.6, z: -2.6, facing: Math.PI / 4 },
    { x: 2.6, z: 2.6, facing: -3 * Math.PI / 4 },
    { x: 2.6, z: -2.6, facing: 3 * Math.PI / 4 },
    { x: -2.6, z: 2.6, facing: -Math.PI / 4 }
  ];

  /* Per-wrestler entrance is ~25 seconds total. */
  var ENTRANCE_SPAWN_HOLD = 1.4, ENTRANCE_CAM_PAN = 4.0, ENTRANCE_POSE = 13.0, ENTRANCE_CLIMB = 3.5, ENTRANCE_TRANSITION = 2.5;
  // 1.4 + 4.0 + (walk ~3s) + 13.0 + 3.5  ~=  25s per wrestler

  /* ---------------- Music & Audio config ---------------- */
  /* Menus only play "Totally Realistic" (guitar, by azali). Entrance themes are untouched. */
  var MUSIC_TRACKS = [
    { id: "totallyrealistic", name: "Totally Realistic", url: "TotallyRealistic.mp3" }
  ];
  var MENU_TRACKS = ["TotallyRealistic.mp3"];

  /* ---------------- Save system ---------------- */
  var SAVE_KEY = "kke_save_v44";
  var defaultSave = { musicEnabled: true, currentMusicId: "unity", crowdNoise: true, entrancesEnabled: true, mobileModeOverride: "auto", musicVolume: 0.45, sfxVolume: 0.8, entranceVolume: 0.7, renderScale: 1.0, textureQuality: "sharp", effectsQuality: "medium", frameCap: "uncapped", customWrestlers: [], selectedBuilder: null };
  function loadSave() { try { return Object.assign({}, defaultSave, (JSON.parse(localStorage.getItem(SAVE_KEY)) || {})); } catch (e) { return Object.assign({}, defaultSave); } }
  function persistSave(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) {} }

  /* ---------------- Match handoff (between pages) ---------------- */
  /* index.html writes the selection here; game.html reads it. */
  var MATCH_KEY = "kke_match_v44";
  function writeMatch(match) { try { sessionStorage.setItem(MATCH_KEY, JSON.stringify(match)); } catch (e) {} }
  function readMatch() { try { var m = sessionStorage.getItem(MATCH_KEY); return m ? JSON.parse(m) : null; } catch (e) { return null; } }
  function clearMatch() { try { sessionStorage.removeItem(MATCH_KEY); } catch (e) {} }

  /* ---------------- Texture generators ---------------- */
  function createDenimTexture() { var c = document.createElement('canvas'); c.width = c.height = 128; var ctx = c.getContext('2d'); ctx.fillStyle = '#2233aa'; ctx.fillRect(0, 0, 128, 128); ctx.strokeStyle = '#111e66'; ctx.lineWidth = 1; for (var i = -128; i < 256; i += 4) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke(); } return new THREE.CanvasTexture(c); }
  function createLuchadorTexture() { var c = document.createElement('canvas'); c.width = c.height = 128; var ctx = c.getContext('2d'); var cs = ['#daa520', '#c0c0c0', '#cc0000', '#c0c0c0']; for (var i = 0; i < 4; i++) { ctx.fillStyle = cs[i]; ctx.fillRect(i * 32, 0, 32, 128); } return new THREE.CanvasTexture(c); }
  function createIslandPrintTexture(accent) { var c = document.createElement('canvas'); c.width = c.height = 128; var ctx = c.getContext('2d'); ctx.fillStyle = '#004422'; ctx.fillRect(0, 0, 128, 128); ctx.fillStyle = accent; for (var y = 0; y < 128; y += 32) { for (var x = 0; x < 128; x += 32) { ctx.beginPath(); ctx.moveTo(x + 16, y + 4); ctx.lineTo(x + 28, y + 28); ctx.lineTo(x + 4, y + 28); ctx.closePath(); ctx.fill(); } } ctx.fillStyle = '#ffdd00'; for (var y2 = 16; y2 < 128; y2 += 32) { for (var x2 = 16; x2 < 128; x2 += 32) { ctx.beginPath(); ctx.arc(x2, y2, 4, 0, Math.PI * 2); ctx.fill(); } } return new THREE.CanvasTexture(c); }
  function createMaskTexture() { var c = document.createElement('canvas'); c.width = c.height = 128; var ctx = c.getContext('2d'); ctx.fillStyle = '#111111'; ctx.fillRect(0, 0, 128, 128); ctx.fillStyle = '#cc0000'; ctx.fillRect(30, 50, 25, 15); ctx.fillRect(73, 50, 25, 15); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(128, 0); ctx.lineTo(100, 40); ctx.lineTo(80, 20); ctx.lineTo(60, 40); ctx.lineTo(40, 20); ctx.lineTo(20, 40); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(36, 54, 15, 7); ctx.fillRect(79, 54, 15, 7); return new THREE.CanvasTexture(c); }
  function createPatternTexture(pattern, color1Hex, color2Hex) { var c = document.createElement('canvas'); c.width = c.height = 128; var ctx = c.getContext('2d'); if (pattern === 'stripes') { ctx.fillStyle = color1Hex; ctx.fillRect(0, 0, 128, 128); ctx.fillStyle = color2Hex; for (var i = 0; i < 128; i += 24) ctx.fillRect(i, 0, 12, 128); } else if (pattern === 'print') { ctx.fillStyle = color1Hex; ctx.fillRect(0, 0, 128, 128); ctx.fillStyle = color2Hex; for (var y = 16; y < 128; y += 32) { for (var x = 16; x < 128; x += 32) { ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill(); } } } return new THREE.CanvasTexture(c); }
  function createTribalTattooTexture() { var c = document.createElement('canvas'); c.width = c.height = 128; var ctx = c.getContext('2d'); ctx.clearRect(0, 0, 128, 128); ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 3; for (var i = 10; i < 120; i += 12) { ctx.beginPath(); ctx.moveTo(i, 5); ctx.lineTo(i + 6, 15); ctx.lineTo(i + 12, 5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i, 123); ctx.lineTo(i + 6, 113); ctx.lineTo(i + 12, 123); ctx.stroke(); } for (var i2 = 0; i2 < 4; i2++) { ctx.beginPath(); ctx.arc(64, 30 + i2 * 20, 5 + i2 * 2, 0, Math.PI * 2); ctx.stroke(); } return new THREE.CanvasTexture(c); }

  /* ---------------- Wrestler roster ---------------- */
  var presetWrestlers = [
    { name: 'JOHN PASSINA', rating: 90, themeUrl: 'john_passina.mp3', colors: { skin: 0xe8b890, trunks: createDenimTexture(), boots: 0x111111, hair: 0x4a3a0a, accent: 0xffffff }, scale: {}, accessories: { armband: true }, ai: { style: 'allrounder', aggression: 0.5, aerial: 0.3 } },
    { name: 'ROMAN STAINS', rating: 95, themeUrl: 'roman_stains.mp3', colors: { skin: 0x8b5a2b, trunks: 0x111111, boots: 0x111111, hair: 0x000000, accent: 0x333333 }, scale: { root: 1.1, torso: 1.15, armThick: 1.2 }, accessories: { vest: true, longHair: true, tattoo: true }, ai: { style: 'brawler', aggression: 0.9, aerial: 0.1 } },
    { name: 'UNDER BAKER', rating: 98, themeUrl: 'under_baker.mp3', colors: { skin: 0xaaaaaa, trunks: 0x220033, boots: 0x111111, hair: 0x000000, accent: 0x660066 }, scale: { root: 1.1, armLen: 1.1, legLen: 1.1 }, accessories: { hat: true, robe: true }, ai: { style: 'methodical', aggression: 0.5, aerial: 0.2 } },
    { name: 'REY CAFETERIO', rating: 88, themeUrl: 'rey_cafeterio.mp3', colors: { skin: 0xd4a373, trunks: createLuchadorTexture(), boots: 0xffffff, hair: 0x000000, accent: 0xffdd44 }, scale: { root: 0.85 }, accessories: { mask: true }, ai: { style: 'highflyer', aggression: 0.6, aerial: 0.85 } },
    { name: 'JIMMY JUICE-BOX', rating: 92, themeUrl: 'jimmy_juice-box.mp3', colors: { skin: 0xc89060, trunks: createIslandPrintTexture('#ff0000'), boots: 0x111111, hair: 0x000000, accent: 0xff0000 }, scale: {}, accessories: {}, ai: { style: 'highflyer', aggression: 0.6, aerial: 0.7 } },
    { name: 'JEY SIPPY-CUP', rating: 92, themeUrl: 'jey_sippy-cup.mp3', colors: { skin: 0xc89060, trunks: createIslandPrintTexture('#0000ff'), boots: 0x111111, hair: 0x000000, accent: 0x0000ff }, scale: {}, accessories: {}, ai: { style: 'highflyer', aggression: 0.6, aerial: 0.7 } },
    { name: 'RANDOM', rating: 0, colors: null, scale: {}, accessories: {}, ai: { style: 'allrounder', aggression: 0.5, aerial: 0.3 } }
  ];

  function getFullRoster() { return presetWrestlers.slice(0, -1).concat(customWrestlers, [presetWrestlers[presetWrestlers.length - 1]]); }
  function getRandomWrestlerConfig() { var r = presetWrestlers.slice(); r.pop(); return r[Math.floor(Math.random() * r.length)]; }

  /* ---------------- Body types & builder ---------------- */
  var BODY_TYPES = {
    lean: { root: 0.95, torso: 0.9, armThick: 0.85, armLen: 1.05 },
    average: { root: 1.0, torso: 1.0, armThick: 1.0, armLen: 1.0 },
    bulky: { root: 1.1, torso: 1.2, armThick: 1.3, armLen: 1.0 },
    tall: { root: 1.15, torso: 1.05, armThick: 1.0, armLen: 1.1, legLen: 1.15 }
  };
  function hexToNum(hex) { return parseInt(String(hex).replace('#', ''), 16); }
  function builderConfigToWrestlerConfig(cfg) {
    var bs = BODY_TYPES[cfg.bodyType] || {};
    var trunkVal;
    if (cfg.pattern === 'solid') trunkVal = hexToNum(cfg.trunks);
    else trunkVal = createPatternTexture(cfg.pattern, cfg.trunks, cfg.accent);
    var accessories = {};
    if (cfg.headType === 'long') accessories.longHair = true;
    if (cfg.headType === 'mask') accessories.mask = true;
    if (cfg.headType === 'hat') accessories.hat = true;
    if (cfg.headType === 'bald') accessories.bald = true;
    return { name: cfg.name || 'CUSTOM', rating: 90, themeUrl: cfg.customThemeUrl || null, customThemeUrl: cfg.customThemeUrl, colors: { skin: hexToNum(cfg.skin), trunks: trunkVal, boots: 0x111111, hair: 0x2a1a0a, accent: hexToNum(cfg.accent) }, scale: bs, accessories: accessories, ai: { style: 'allrounder', aggression: 0.5, aerial: 0.3 } };
  }

  /* ---------------- createWrestler + rigging ---------------- */
  function createWrestler(config) {
    config = config || {};
    var colors = config.colors || {};
    var skinColor = colors.skin != null ? colors.skin : 0xd4a373;
    var trunkColor = colors.trunks != null ? colors.trunks : 0xcc2222;
    var bootColor = colors.boots != null ? colors.boots : 0x1a1a1a;
    var hairColor = colors.hair != null ? colors.hair : 0x2a1a0a;
    var accentColor = colors.accent != null ? colors.accent : 0xffffff;
    var skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
    var trunkMat;
    if (trunkColor instanceof THREE.Texture) trunkMat = new THREE.MeshStandardMaterial({ map: trunkColor, roughness: 0.5, metalness: 0.1 });
    else trunkMat = new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.5, metalness: 0.15 });
    var bootMat = new THREE.MeshStandardMaterial({ color: bootColor, roughness: 0.4, metalness: 0.2 });
    var hasMask = config.accessories && config.accessories.mask || false;
    var isBald = config.accessories && config.accessories.bald || false;
    var headMat = hasMask ? new THREE.MeshStandardMaterial({ map: createMaskTexture(), roughness: 0.6 }) : skinMat;
    var hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.8 });
    var accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.4, emissive: accentColor, emissiveIntensity: 0.25 });
    var root = new THREE.Group();
    var torsoPivot = new THREE.Group(); torsoPivot.position.set(0, 0.1, 0); root.add(torsoPivot);
    var ts = (config.scale && config.scale.torso) || 1.0;
    var torso = new THREE.Mesh(new THREE.BoxGeometry(1.28 * ts, 1.4 * ts, 0.66 * ts), skinMat); torso.position.y = 0.78; torso.castShadow = true; torsoPivot.add(torso);
    var pec = new THREE.Mesh(new THREE.BoxGeometry(1.3 * ts, 0.07, 0.68 * ts), accentMat); pec.position.y = 1.18; torsoPivot.add(pec);
    var trunk = new THREE.Mesh(new THREE.BoxGeometry(1.32 * ts, 0.42, 0.7), trunkMat); trunk.position.y = 0.14; trunk.castShadow = true; torsoPivot.add(trunk);
    var buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.04), accentMat); buckle.position.set(0, 0.14, 0.36); torsoPivot.add(buckle);
    var headPivot = new THREE.Group(); headPivot.position.set(0, 1.55, 0); torsoPivot.add(headPivot);
    var head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.62), headMat); head.castShadow = true; headPivot.add(head);
    if (!hasMask) {
      var ew = new THREE.MeshBasicMaterial({ color: 0xffffff }), eb = new THREE.MeshBasicMaterial({ color: 0x000000 });
      [[-0.14, 0.04], [0.14, 0.04]].forEach(function (p) { var x = p[0], y = p[1]; var e = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.02), ew); e.position.set(x, y, 0.32); headPivot.add(e); var pp = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 0.02), eb); pp.position.set(x, y, 0.34); headPivot.add(pp); });
      var browMat = new THREE.MeshBasicMaterial({ color: hairColor }); var browGeo = new THREE.BoxGeometry(0.18, 0.045, 0.04);
      var bL = new THREE.Mesh(browGeo, browMat); bL.position.set(-0.14, 0.17, 0.32); bL.rotation.z = -0.25; headPivot.add(bL);
      var bR = new THREE.Mesh(browGeo, browMat); bR.position.set(0.14, 0.17, 0.32); bR.rotation.z = 0.25; headPivot.add(bR);
      var mouth = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.02), eb); mouth.position.set(0, -0.18, 0.32); headPivot.add(mouth);
    }
    if (!hasMask && !isBald) {
      if (config.accessories && config.accessories.longHair) { var hb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.2), hairMat); hb.position.set(0, 0.1, -0.4); headPivot.add(hb); var ht = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.66), hairMat); ht.position.y = 0.28; headPivot.add(ht); }
      else { var hair = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.66), hairMat); hair.position.y = 0.28; headPivot.add(hair); }
    }
    if (config.accessories && config.accessories.hat) { var hm = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }); var brim = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.05, 24), hm); var top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.4, 24), hm); top.position.y = 0.2; var hg = new THREE.Group(); hg.add(brim); hg.add(top); hg.position.y = 0.4; hg.name = 'hat'; headPivot.add(hg); }
    if (config.accessories && config.accessories.robe) { var robeMat = new THREE.MeshStandardMaterial({ color: 0x110022, roughness: 0.9, side: THREE.DoubleSide }); var robe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 0.2), robeMat); robe.position.set(0, 0.8, -0.3); robe.castShadow = true; robe.name = 'robe'; root.add(robe); }
    if (config.accessories && config.accessories.vest) { var vm = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8, side: THREE.DoubleSide }); var vest = new THREE.Mesh(new THREE.BoxGeometry(1.4 * ts, 1.3, 0.8), vm); vest.position.y = 0.75; vest.castShadow = true; torsoPivot.add(vest); }
    function buildLimb(uR, uL, lR, lL, isLeg, isLeftArm) {
      var rp = new THREE.Group();
      var um = new THREE.Mesh(new THREE.CylinderGeometry(uR * 0.85, uR, uL, 14), isLeg ? bootMat : skinMat); um.position.y = -uL / 2; um.castShadow = true; rp.add(um);
      if (isLeftArm && config.accessories && config.accessories.tattoo && !isLeg) { var tatTex = createTribalTattooTexture(); var tatMat = new THREE.MeshStandardMaterial({ map: tatTex, transparent: true, roughness: 0.7 }); um.material = tatMat; }
      var mp = new THREE.Group(); mp.position.y = -uL; rp.add(mp);
      var j = new THREE.Mesh(new THREE.SphereGeometry(uR * 0.95, 14, 12), isLeg ? bootMat : skinMat); mp.add(j);
      var lm = new THREE.Mesh(new THREE.CylinderGeometry(lR * 0.8, lR, lL, 14), skinMat); lm.position.y = -lL / 2; lm.castShadow = true; mp.add(lm);
      var st = new THREE.Mesh(new THREE.CylinderGeometry(lR * 1.08, lR * 1.08, 0.14, 14), accentMat); st.position.y = -0.06; mp.add(st);
      var ep = new THREE.Object3D(); ep.position.y = -lL; mp.add(ep);
      /* endPivot already sits at the wrist/ankle (y = -lL in midPivot space),
         so hands/feet are positioned relative to it — NOT offset by -lL again. */
      if (isLeg) { var f = new THREE.Mesh(new THREE.BoxGeometry(lR * 2.2, lR * 1.3, lR * 3), bootMat); f.position.set(0, -lR * 0.5, lR * 0.9); f.castShadow = true; ep.add(f); }
      else { var h = new THREE.Mesh(new THREE.BoxGeometry(lR * 2.3, lR * 2.3, lR * 1.1), skinMat); h.position.y = -lR * 0.9; h.castShadow = true; ep.add(h); }
      return { rootPivot: rp, upperMesh: um, midPivot: mp, lowerMesh: lm, endPivot: ep, upperLen: uL, lowerLen: lL };
    }
    var aUL = 0.62 * ((config.scale && config.scale.armLen) || 1), aLL = 0.58 * ((config.scale && config.scale.armLen) || 1);
    var aUR = 0.17 * ((config.scale && config.scale.armThick) || 1), aLR = 0.14 * ((config.scale && config.scale.armThick) || 1);
    var armL = buildLimb(aUR, aUL, aLR, aLL, false, true); armL.rootPivot.position.set(-0.8 * ts, 1.4, 0); torsoPivot.add(armL.rootPivot);
    var armR = buildLimb(aUR, aUL, aLR, aLL, false, false); armR.rootPivot.position.set(0.8 * ts, 1.4, 0); torsoPivot.add(armR.rootPivot);
    if (config.accessories && config.accessories.armband) { var bm = new THREE.MeshStandardMaterial({ color: 0x00ff00, roughness: 0.4 }); var band = new THREE.Mesh(new THREE.CylinderGeometry(aUR * 1.3, aUR * 1.3, 0.08, 12), bm); band.position.y = -aUL * 0.3; armL.rootPivot.add(band); }
    var defLegLen = 0.72 + 0.68 + 0.18 * 0.5;
    var lUL = 0.72 * ((config.scale && config.scale.legLen) || 1), lLL = 0.68 * ((config.scale && config.scale.legLen) || 1);
    var legL = buildLimb(0.24, lUL, 0.18, lLL, true, false); legL.rootPivot.position.set(-0.32 * ts, 0.1 + (lUL + lLL + 0.18 * 0.5 - defLegLen), 0); root.add(legL.rootPivot);
    var legR = buildLimb(0.24, lUL, 0.18, lLL, true, false); legR.rootPivot.position.set(0.32 * ts, 0.1 + (lUL + lLL + 0.18 * 0.5 - defLegLen), 0); root.add(legR.rootPivot);
    var rs = (config.scale && config.scale.root) || 1.0;
    root.position.y = (-(0.1 - defLegLen)) / rs + RING_FLOOR_Y;
    root.scale.setScalar(rs);
    return { root: root, torsoPivot: torsoPivot, headPivot: headPivot, armL: armL, armR: armR, legL: legL, legR: legR };
  }

  /* ---------------- IK ---------------- */
  function solveTwoBoneIK(limb, targetWorld, bendDirSign) {
    var rp = limb.rootPivot, parent = rp.parent;
    rp.updateWorldMatrix(true, true);
    var tl = new THREE.Vector3();
    if (parent) { parent.updateWorldMatrix(true, false); tl.copy(targetWorld).applyMatrix4(parent.matrixWorld.clone().invert()); } else tl.copy(targetWorld);
    var sl = rp.position.clone();
    var tt = new THREE.Vector3().subVectors(tl, sl);
    var d = tt.length();
    var L1 = limb.upperLen, L2 = limb.lowerLen;
    d = Math.max(Math.abs(L1 - L2) + 0.0001, Math.min(L1 + L2 - 0.0001, d));
    var dir = tt.lengthSq() < 1e-8 ? new THREE.Vector3(0, -1, 0) : tt.clone().normalize();
    var cosE = (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2);
    var bendAmt = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosE)));
    var cosS = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
    var shOff = Math.acos(Math.max(-1, Math.min(1, cosS)));
    var pole = new THREE.Vector3(0, -1, 0); pole.sub(dir.clone().multiplyScalar(dir.dot(pole)));
    if (pole.lengthSq() < 1e-6) { pole.set(0, 0, 1).sub(dir.clone().multiplyScalar(dir.dot(new THREE.Vector3(0, 0, 1)))); if (pole.lengthSq() < 1e-6) pole.set(1, 0, 0); }
    pole.normalize();
    var ba = new THREE.Vector3().crossVectors(dir, pole).normalize().multiplyScalar(bendDirSign);
    var sd = dir.clone().applyAxisAngle(ba, shOff);
    var lY = sd.clone().negate(), lX = ba.clone();
    var lZ = new THREE.Vector3().crossVectors(lX, lY);
    if (lZ.lengthSq() < 1e-6) lZ.set(0, 0, 1); lZ.normalize();
    rp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(lX, lY, lZ));
    limb.midPivot.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -bendAmt);
  }

  /* ---------------- Poses ---------------- */
  function resetLimb(l) { l.rootPivot.rotation.set(0, 0, 0); l.midPivot.rotation.set(0, 0, 0); }
  function lerpAngle(a, b, t) { var d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }
  function poseIdle(r, t) { var b = Math.sin(t * 2.2) * 0.04; r.torsoPivot.rotation.x = b * 0.4; r.torsoPivot.rotation.z = 0; r.torsoPivot.position.y = 0.1 + b * 0.5; r.headPivot.rotation.y = Math.sin(t * 0.6) * 0.12; r.headPivot.rotation.x = 0; r.armL.rootPivot.rotation.set(0, 0, 0.18); r.armL.midPivot.rotation.set(-0.35, 0, 0); r.armR.rootPivot.rotation.set(0, 0, -0.18); r.armR.midPivot.rotation.set(-0.35, 0, 0); r.legL.rootPivot.rotation.set(0, 0, 0.06); r.legL.midPivot.rotation.set(0, 0, 0); r.legR.rootPivot.rotation.set(0, 0, -0.06); r.legR.midPivot.rotation.set(0, 0, 0); }
  function poseWalk(r, t, sf) { var f = t * 7.5 * Math.max(0.4, sf); r.armL.rootPivot.rotation.set(Math.sin(f) * 0.7, 0, 0.15); r.armL.midPivot.rotation.set(-0.4 + Math.sin(f) * 0.15, 0, 0); r.armR.rootPivot.rotation.set(-Math.sin(f) * 0.7, 0, -0.15); r.armR.midPivot.rotation.set(-0.4 - Math.sin(f) * 0.15, 0, 0); r.legL.rootPivot.rotation.set(-Math.sin(f) * 0.65, 0, 0.05); r.legL.midPivot.rotation.set(Math.max(0, Math.sin(f)) * 0.8, 0, 0); r.legR.rootPivot.rotation.set(Math.sin(f) * 0.65, 0, -0.05); r.legR.midPivot.rotation.set(Math.max(0, -Math.sin(f)) * 0.8, 0, 0); r.torsoPivot.rotation.x = Math.abs(Math.sin(f)) * 0.06; r.torsoPivot.rotation.z = 0; r.torsoPivot.position.y = 0.1 + Math.abs(Math.sin(f)) * 0.06; r.headPivot.rotation.x = 0; r.headPivot.rotation.y = 0; }
  function poseStance(r, t) { var b = Math.sin(t * 4) * 0.04; r.torsoPivot.position.y = 0.1 + b; r.torsoPivot.rotation.x = 0.12; r.torsoPivot.rotation.z = 0; r.headPivot.rotation.x = 0.05; r.headPivot.rotation.y = 0; r.legL.rootPivot.rotation.set(0.12, 0, 0.18); r.legL.midPivot.rotation.set(0.35, 0, 0); r.legR.rootPivot.rotation.set(0.12, 0, -0.18); r.legR.midPivot.rotation.set(0.35, 0, 0); r.armL.rootPivot.rotation.set(-0.2, 0, 0.3); r.armL.midPivot.rotation.set(-0.7, 0, 0); r.armR.rootPivot.rotation.set(-0.2, 0, -0.3); r.armR.midPivot.rotation.set(-0.7, 0, 0); }
  function poseHitstun(r, t) { r.torsoPivot.rotation.x = -0.35 - Math.sin(t * 25) * 0.08; r.torsoPivot.position.y = 0.1; r.headPivot.rotation.x = -0.4; r.headPivot.rotation.y = Math.sin(t * 15) * 0.15; r.armL.rootPivot.rotation.set(-0.6, 0, 0.4); r.armL.midPivot.rotation.set(-1.0, 0, 0); r.armR.rootPivot.rotation.set(-0.6, 0, -0.4); r.armR.midPivot.rotation.set(-1.0, 0, 0); r.legL.rootPivot.rotation.set(-0.2, 0, 0.15); r.legL.midPivot.rotation.set(0.5, 0, 0); r.legR.rootPivot.rotation.set(-0.2, 0, -0.15); r.legR.midPivot.rotation.set(0.5, 0, 0); }
  function poseDowned(r, t) { var tw = Math.sin(t * 3) * 0.02; r.torsoPivot.rotation.x = -Math.PI / 2.1 + tw; r.torsoPivot.position.y = -0.5; r.torsoPivot.rotation.z = 0.1; r.headPivot.rotation.x = -0.3; r.headPivot.rotation.y = 0.2; r.armL.rootPivot.rotation.set(-1.3, 0.3, 0.6); r.armL.midPivot.rotation.set(-0.4, 0, 0); r.armR.rootPivot.rotation.set(-1.3, -0.3, -0.6); r.armR.midPivot.rotation.set(-0.4, 0, 0); r.legL.rootPivot.rotation.set(-0.5, 0, 0.3); r.legL.midPivot.rotation.set(1.0, 0, 0); r.legR.rootPivot.rotation.set(-0.5, 0, -0.2); r.legR.midPivot.rotation.set(0.8, 0, 0); }
  function poseFainted(r, t) { r.torsoPivot.rotation.x = -Math.PI / 2; r.torsoPivot.position.y = -0.55; r.torsoPivot.rotation.z = 0; r.headPivot.rotation.x = -0.4; r.headPivot.rotation.y = 0; r.armL.rootPivot.rotation.set(-1.5, 0, 0.4); r.armL.midPivot.rotation.set(-0.3, 0, 0); r.armR.rootPivot.rotation.set(-1.5, 0, -0.4); r.armR.midPivot.rotation.set(-0.3, 0, 0); r.legL.rootPivot.rotation.set(-0.3, 0, 0.15); r.legL.midPivot.rotation.set(0.5, 0, 0); r.legR.rootPivot.rotation.set(-0.3, 0, -0.15); r.legR.midPivot.rotation.set(0.5, 0, 0); }
  function poseClimbing(r, t, p) { var c = 0.3 + p * 0.3; r.torsoPivot.rotation.x = c; r.torsoPivot.position.y = 0.1 - p * 0.1; r.headPivot.rotation.x = -0.1 - p * 0.1; r.headPivot.rotation.y = Math.sin(t * 3) * 0.05; r.armL.rootPivot.rotation.set(-0.6 - p * 0.3, 0, 0.5); r.armL.midPivot.rotation.set(-0.9, 0, 0); r.armR.rootPivot.rotation.set(-0.6 - p * 0.3, 0, -0.5); r.armR.midPivot.rotation.set(-0.9, 0, 0); r.legL.rootPivot.rotation.set(0.9 + p * 0.3, 0, 0.25); r.legL.midPivot.rotation.set(1.3 + p * 0.2, 0, 0); r.legR.rootPivot.rotation.set(0.9 + p * 0.3, 0, -0.25); r.legR.midPivot.rotation.set(1.3 + p * 0.2, 0, 0); }
  function posePerched(r, t) { var b = Math.sin(t * 2) * 0.03; r.torsoPivot.rotation.x = 0.2 + b; r.torsoPivot.position.y = 0.1; r.headPivot.rotation.x = -0.1; r.headPivot.rotation.y = Math.sin(t * 0.5) * 0.1; r.armL.rootPivot.rotation.set(-0.9, 0, 0.7); r.armL.midPivot.rotation.set(-0.4, 0, 0); r.armR.rootPivot.rotation.set(-0.9, 0, -0.7); r.armR.midPivot.rotation.set(-0.4, 0, 0); r.legL.rootPivot.rotation.set(0.4, 0, 0.35); r.legL.midPivot.rotation.set(0.6, 0, 0); r.legR.rootPivot.rotation.set(0.4, 0, -0.35); r.legR.midPivot.rotation.set(0.6, 0, 0); }
  function poseDiving(r, t, p) { var l = -0.3 - p * 0.4; r.torsoPivot.rotation.x = l; r.torsoPivot.position.y = 0.1; r.headPivot.rotation.x = -0.3 - p * 0.2; r.headPivot.rotation.y = 0; r.armL.rootPivot.rotation.set(-1.5 - p * 0.2, 0, 0.15); r.armL.midPivot.rotation.set(-0.1, 0, 0); r.armR.rootPivot.rotation.set(-1.5 - p * 0.2, 0, -0.15); r.armR.midPivot.rotation.set(-0.1, 0, 0); r.legL.rootPivot.rotation.set(0.2, 0, 0.2); r.legL.midPivot.rotation.set(0.3, 0, 0); r.legR.rootPivot.rotation.set(0.2, 0, -0.2); r.legR.midPivot.rotation.set(0.3, 0, 0); }
  function posePinning(r, t) { var b = Math.sin(t * 6) * 0.03; r.torsoPivot.rotation.x = 0.7 + b; r.torsoPivot.position.y = -0.3; r.headPivot.rotation.x = 0.3; r.headPivot.rotation.y = 0; r.armL.rootPivot.rotation.set(-1.4, 0, 0.4); r.armL.midPivot.rotation.set(-0.6, 0, 0); r.armR.rootPivot.rotation.set(-1.4, 0, -0.4); r.armR.midPivot.rotation.set(-0.6, 0, 0); r.legL.rootPivot.rotation.set(0.4, 0, 0.25); r.legL.midPivot.rotation.set(0.6, 0, 0); r.legR.rootPivot.rotation.set(0.4, 0, -0.25); r.legR.midPivot.rotation.set(0.6, 0, 0); }
  function posePinned(r, t, s) { var sq = Math.sin(t * 12) * 0.05 * s; r.torsoPivot.rotation.x = -Math.PI / 2.1 + sq; r.torsoPivot.position.y = -0.5; r.torsoPivot.rotation.z = sq * 2; r.headPivot.rotation.x = -0.2; r.headPivot.rotation.y = Math.sin(t * 8) * 0.1; r.armL.rootPivot.rotation.set(-1.6 + sq, 0, 0.5); r.armL.midPivot.rotation.set(-0.8, 0, 0); r.armR.rootPivot.rotation.set(-1.6 - sq, 0, -0.5); r.armR.midPivot.rotation.set(-0.8, 0, 0); r.legL.rootPivot.rotation.set(-0.3 + sq, 0, 0.3); r.legL.midPivot.rotation.set(0.4 + Math.abs(Math.sin(t * 10)) * 0.5, 0, 0); r.legR.rootPivot.rotation.set(-0.3 - sq, 0, -0.3); r.legR.midPivot.rotation.set(0.4 + Math.abs(Math.sin(t * 10 + 1)) * 0.5, 0, 0); }
  function poseEntering(r, t, p) { var c = Math.sin(Math.PI * p) * 0.5; r.torsoPivot.rotation.x = 0.3 + c; r.torsoPivot.position.y = 0.1 - c * 0.2; r.headPivot.rotation.x = -0.1; r.headPivot.rotation.y = 0; r.armL.rootPivot.rotation.set(-0.8, 0, 0.3); r.armL.midPivot.rotation.set(-0.6, 0, 0); r.armR.rootPivot.rotation.set(-0.8, 0, -0.3); r.armR.midPivot.rotation.set(-0.6, 0, 0); r.legL.rootPivot.rotation.set(0.5 + c, 0, 0.15); r.legL.midPivot.rotation.set(0.6 + c, 0, 0); r.legR.rootPivot.rotation.set(0.5 + c, 0, -0.15); r.legR.midPivot.rotation.set(0.6 + c, 0, 0); }
  function poseEntranceIdle(rig, t) { var sway = Math.sin(t * 2.2) * 0.04; var chest = Math.sin(t * 1.4) * 0.05; rig.torsoPivot.rotation.z = sway; rig.torsoPivot.rotation.x = chest - 0.05; rig.headPivot.rotation.y = Math.sin(t * 1.1) * 0.15; rig.armL.rootPivot.rotation.z = 0.08 + Math.sin(t * 3.0) * 0.05; rig.armR.rootPivot.rotation.z = -0.08 - Math.sin(t * 3.0) * 0.05; }
  function poseHoldingTable(r, t) { var b = Math.sin(t * 2) * 0.03; r.torsoPivot.rotation.x = 0.1 + b; r.torsoPivot.position.y = 0.1; r.headPivot.rotation.x = -0.2; r.headPivot.rotation.y = 0; r.armL.rootPivot.rotation.set(-2.5, 0, 0.3); r.armL.midPivot.rotation.set(-0.1, 0, 0); r.armR.rootPivot.rotation.set(-2.5, 0, -0.3); r.armR.midPivot.rotation.set(-0.1, 0, 0); r.legL.rootPivot.rotation.set(0.1, 0, 0.15); r.legL.midPivot.rotation.set(0.2, 0, 0); r.legR.rootPivot.rotation.set(0.1, 0, -0.15); r.legR.midPivot.rotation.set(0.2, 0, 0); }
  function poseRopeClimb(r, t, p) { var lean = 0.3 + p * 0.5; r.torsoPivot.rotation.x = lean; r.torsoPivot.position.y = 0.1 + p * 0.3; r.headPivot.rotation.x = -0.1 - p * 0.2; r.armL.rootPivot.rotation.set(-1.5 - p * 0.5, 0, 0.3); r.armL.midPivot.rotation.set(-0.3, 0, 0); r.armR.rootPivot.rotation.set(-1.5 - p * 0.5, 0, -0.3); r.armR.midPivot.rotation.set(-0.3, 0, 0); r.legL.rootPivot.rotation.set(0.3 + p * 0.4, 0, 0.1); r.legL.midPivot.rotation.set(0.5 + p * 0.3, 0, 0); r.legR.rootPivot.rotation.set(0.3 + p * 0.4, 0, -0.1); r.legR.midPivot.rotation.set(0.5 + p * 0.3, 0, 0); }
  function poseRopeJump(r, t, p) { var lean = -0.2 - p * 0.3; r.torsoPivot.rotation.x = lean; r.torsoPivot.position.y = 0.1; r.headPivot.rotation.x = -0.2; r.armL.rootPivot.rotation.set(-1.8 - p * 0.2, 0, 0.2); r.armL.midPivot.rotation.set(-0.2, 0, 0); r.armR.rootPivot.rotation.set(-1.8 - p * 0.2, 0, -0.2); r.armR.midPivot.rotation.set(-0.2, 0, 0); r.legL.rootPivot.rotation.set(0.3, 0, 0.15); r.legL.midPivot.rotation.set(0.4, 0, 0); r.legR.rootPivot.rotation.set(0.3, 0, -0.15); r.legR.midPivot.rotation.set(0.4, 0, 0); }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ---------------- Arena builders ---------------- */
  function createKKEEmblem() {
    var tex = new THREE.TextureLoader().load("profile.png");
    return new THREE.Mesh(new THREE.CircleGeometry(2.4, 64), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  }
  function buildRing() {
    var ring = new THREE.Group(); var extent = RING_HALF + 0.5;
    var mat = new THREE.Mesh(new THREE.BoxGeometry(RING_HALF * 2 + 1, 1.3, RING_HALF * 2 + 1), new THREE.MeshStandardMaterial({ color: 0x1a1a35, roughness: 0.85 }));
    mat.position.y = 0.15; mat.receiveShadow = true; ring.add(mat);
    var emblem = createKKEEmblem();
    emblem.rotation.x = -Math.PI / 2; emblem.position.y = RING_FLOOR_Y + 0.02;
    ring.add(emblem);
    var bm = new THREE.MeshBasicMaterial({ color: 0xffee44, transparent: true, opacity: 0.35 });
    var bp = [[RING_HALF, RING_HALF], [-RING_HALF, RING_HALF], [-RING_HALF, -RING_HALF], [RING_HALF, -RING_HALF]];
    for (var i = 0; i < 4; i++) { var a = bp[i], b = bp[(i + 1) % 4]; var len = Math.hypot(b[0] - a[0], b[1] - a[1]); var line = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.08), bm); line.position.set((a[0] + b[0]) / 2, RING_FLOOR_Y, (a[1] + b[1]) / 2); line.rotation.y = Math.atan2(b[1] - a[1], b[0] - a[0]); ring.add(line); }
    var am = new THREE.MeshStandardMaterial({ color: 0x0e0e1a, roughness: 0.6 });
    var aH = 0.55, aW = 0.4;
    [[extent, 0, 'z', aW, aH, extent * 2 + aW], [-extent, 0, 'z', aW, aH, extent * 2 + aW], [0, extent, 'x', extent * 2 + aW, aH, aW], [0, -extent, 'x', extent * 2 + aW, aH, aW]].forEach(function (p) { var x = p[0], y = p[1], z = p[2], w = p[3], h = p[4], d = p[5]; var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), am); m.position.set(x, RING_FLOOR_Y + y + aH / 2 - 0.2, z); m.castShadow = true; m.receiveShadow = true; ring.add(m); });
    var pm = new THREE.MeshStandardMaterial({ color: 0x2a2a3a, metalness: 0.7, roughness: 0.3 });
    var cc = [0xff4466, 0xffee44, 0x44ff66, 0x44aaff];
    var cs = [[extent, extent], [-extent, extent], [-extent, -extent], [extent, -extent]];
    cs.forEach(function (c, i) { var x = c[0], z = c[1]; var post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 3.4, 14), pm); post.position.set(x, RING_FLOOR_Y + 0.85, z); post.castShadow = true; ring.add(post); var cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), new THREE.MeshBasicMaterial({ color: cc[i] })); cap.position.set(x, RING_FLOOR_Y + 2.65, z); ring.add(cap); var pl = new THREE.PointLight(cc[i], 0.5, 6); pl.position.set(x, RING_FLOOR_Y + 2.6, z); ring.add(pl); var zm = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.4, 24), new THREE.MeshBasicMaterial({ color: cc[i], transparent: true, opacity: 0.15, side: THREE.DoubleSide })); zm.rotation.x = -Math.PI / 2; zm.position.set(x, RING_FLOOR_Y - 0.78, z); ring.add(zm); });
    var rm = new THREE.MeshStandardMaterial({ color: 0xeeeeee, emissive: 0x222222, roughness: 0.4 });
    for (var lvl = 0; lvl < 3; lvl++) { var y = RING_FLOOR_Y - 0.2 + lvl * 0.75; [[extent, 0, 'z'], [-extent, 0, 'z'], [0, extent, 'x'], [0, -extent, 'x']].forEach(function (p) { var x = p[0], z = p[1], axis = p[2]; var rope = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, extent * 2, 8), rm); if (axis === 'z') rope.rotation.x = Math.PI / 2; else rope.rotation.z = Math.PI / 2; rope.position.set(x, y, z); ring.add(rope); }); }
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ color: 0x05050a, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.5; ground.receiveShadow = true; ring.add(ground);
    return ring;
  }
  function buildBarricades() {
    /* Barricades leave a gap (|x| < 3) on the north & south sides so wrestlers
       walk THROUGH the opening on the entrance ramps instead of clipping the fence. */
    var group = new THREE.Group();
    var mat = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.6, metalness: 0.3 });
    var stripeMat = new THREE.MeshBasicMaterial({ color: 0xffee44 });
    function seg(w, d, x, z) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.5, d), mat); m.position.set(x, 0.75, z); m.castShadow = true; group.add(m);
      var s = new THREE.Mesh(new THREE.BoxGeometry(w === 0.2 ? 0.24 : w, 0.08, d === 0.2 ? 0.24 : d), stripeMat); s.position.set(x, 1.2, z); group.add(s);
    }
    // north & south: two segments each, leaving a 6-unit gap centred on the ramps
    seg(13, 0.2, -9.5, -16); seg(13, 0.2, 9.5, -16);
    seg(13, 0.2, -9.5, 16); seg(13, 0.2, 9.5, 16);
    // east & west: solid
    seg(0.2, 32, 16, 0); seg(0.2, 32, -16, 0);
    return group;
  }
  function buildEntranceArea() {
    var group = new THREE.Group();
    var rm = new THREE.MeshStandardMaterial({ color: 0x111122, roughness: 0.8 });
    var sm = new THREE.MeshStandardMaterial({ color: 0x222238, metalness: 0.6, roughness: 0.4 });
    [[1, 0xff4466], [-1, 0x44aaff]].forEach(function (pair) { var zS = pair[0], col = pair[1]; var z = 19 * zS;
      var ramp = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.08, 11), rm); ramp.position.set(0, 0.04, z * 0.6); ramp.receiveShadow = true; group.add(ramp);
      [-1.8, 1.8].forEach(function (x) { var s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 11), new THREE.MeshBasicMaterial({ color: col })); s.position.set(x, 0.09, z * 0.6); group.add(s); });
      [-2.2, 2.2].forEach(function (x) { var p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.5, 0.35), sm); p.position.set(x, 2.75, z); p.castShadow = true; group.add(p); var s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5, 0.06), new THREE.MeshBasicMaterial({ color: col })); s.position.set(x + (x > 0 ? 0.2 : -0.2), 2.75, z); group.add(s); });
      var beam = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.4, 0.35), sm); beam.position.set(0, 5.5, z); beam.castShadow = true; group.add(beam);
      var stage = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.15, 1.5), rm); stage.position.set(0, 0.075, z); stage.receiveShadow = true; group.add(stage);
    });
    return group;
  }
  function buildCrowd(scene, store) {
    /* Higher-quality crowd: tiered stands with riser geometry, varied shirt colors,
       varied skin tones, arms (some raised, cheering), and slight per-person rotation. */
    var rings = [
      { radius: 20, count: 40, yS: 0.6, scale: 0.95 },
      { radius: 23, count: 48, yS: 1.3, scale: 1.0 },
      { radius: 26, count: 56, yS: 2.0, scale: 1.05 },
      { radius: 29, count: 64, yS: 2.8, scale: 1.1 }
    ];
    // stands (dark risers under each ring of fans)
    var riserMat = new THREE.MeshStandardMaterial({ color: 0x14141f, roughness: 0.95 });
    rings.forEach(function (ring) {
      var riser = new THREE.Mesh(new THREE.CylinderGeometry(ring.radius + 1.4, ring.radius + 1.4, 0.5, 48, 1, true), riserMat);
      riser.position.y = ring.yS + 0.25;
      scene.add(riser);
      var floor = new THREE.Mesh(new THREE.RingGeometry(ring.radius - 1.4, ring.radius + 1.4, 48), riserMat);
      floor.rotation.x = -Math.PI / 2; floor.position.y = ring.yS + 0.5;
      scene.add(floor);
    });
    var shirtHues = [0.0, 0.05, 0.12, 0.3, 0.55, 0.6, 0.65, 0.85];
    var skinTones = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0x5c3a21];
    var hairColors = [0x1a1208, 0x3b2a14, 0x6b4a24, 0x0d0d0d, 0x777777];
    rings.forEach(function (ring) {
      for (var i = 0; i < ring.count; i++) {
        var angle = (i / ring.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
        var r = ring.radius + (Math.random() - 0.5) * 1.6;
        var x = Math.cos(angle) * r, z = Math.sin(angle) * r;
        if (Math.abs(x) < 8 && Math.abs(z) > 7) continue; // keep the entrance aisles clear
        var g = new THREE.Group();
        var hue = shirtHues[Math.floor(Math.random() * shirtHues.length)] + (Math.random() - 0.5) * 0.04;
        var shirtMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(hue, 0.45 + Math.random() * 0.3, 0.28 + Math.random() * 0.3), roughness: 0.85 });
        var skinMat = new THREE.MeshStandardMaterial({ color: skinTones[Math.floor(Math.random() * skinTones.length)], roughness: 0.7 });
        var hairMat = new THREE.MeshStandardMaterial({ color: hairColors[Math.floor(Math.random() * hairColors.length)], roughness: 0.9 });
        // torso
        var body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.4), shirtMat); body.position.y = 0.42;
        g.add(body);
        // head + hair cap
        var head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), skinMat); head.position.y = 1.06; g.add(head);
        var hair = new THREE.Mesh(new THREE.SphereGeometry(0.215, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat); hair.position.y = 1.09; g.add(hair);
        // arms — some raised (cheering), some down
        var raised = Math.random() < 0.45;
        [-1, 1].forEach(function (side) {
          var arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.62, 0.13), Math.random() < 0.5 ? shirtMat : skinMat);
          if (raised) { arm.position.set(side * 0.42, 0.95, 0); arm.rotation.z = side * 0.35; }
          else { arm.position.set(side * 0.4, 0.45, 0); arm.rotation.z = side * 0.12; }
          g.add(arm);
        });
        // legs (seated look: short stubs)
        [-1, 1].forEach(function (side) {
          var leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 0.2), new THREE.MeshStandardMaterial({ color: 0x1c1c28, roughness: 0.9 }));
          leg.position.set(side * 0.17, -0.12, 0.08);
          g.add(leg);
        });
        g.position.set(x, ring.yS + 0.5, z);
        g.lookAt(0, g.position.y, 0);
        g.rotation.y += (Math.random() - 0.5) * 0.3;
        var s = ring.scale * (0.9 + Math.random() * 0.25);
        g.scale.setScalar(s);
        g.userData = { baseScale: s, baseY: ring.yS + 0.5, phase: Math.random() * Math.PI * 2, raised: raised };
        scene.add(g); if (store) store.push(g);
      }
    });
  }

  /* ---------------- Weapon meshes ---------------- */
  function createChairMesh() { var g = new THREE.Group(); var m = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.7, roughness: 0.3 }); var seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), m); seat.position.y = 0.45; g.add(seat); var back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.06), m); back.position.set(0, 0.83, -0.27); g.add(back); [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].forEach(function (p) { var x = p[0], z = p[1]; var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), m); leg.position.set(x, 0, z); g.add(leg); }); g.userData.baseY = RING_FLOOR_Y; return g; }
  function createTableMesh() { var g = new THREE.Group(); var m = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.8 }); var top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 1.4), m); top.position.y = 0.8; top.castShadow = true; g.add(top); [[-1.0, -0.6], [1.0, -0.6], [-1.0, 0.6], [1.0, 0.6]].forEach(function (p) { var x = p[0], z = p[1]; var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), m); leg.position.set(x, 0.4, z); leg.castShadow = true; g.add(leg); }); g.userData.baseY = RING_FLOOR_Y; return g; }
  function createBrokenTableMesh() { var g = new THREE.Group(); var m = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.8 }); var h1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.4), m); h1.position.set(-0.5, 0.1, 0); h1.rotation.z = 0.3; h1.castShadow = true; g.add(h1); var h2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.4), m); h2.position.set(0.5, 0.05, 0); h2.rotation.z = -0.2; h2.castShadow = true; g.add(h2); [[-0.7, 0.4, 0.5], [0.8, -0.3, -0.3]].forEach(function (p) { var x = p[0], z = p[1], r = p[2]; var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8), m); leg.position.set(x, 0.2, z); leg.rotation.z = r; g.add(leg); }); g.userData.baseY = RING_FLOOR_Y; return g; }
  function createKendoMesh() { var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }); var mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8), m); mesh.userData.baseY = RING_FLOOR_Y; return mesh; }
  function createBatMesh() {
    var g = new THREE.Group();
    var wood = new THREE.MeshStandardMaterial({ color: 0xb5813f, roughness: 0.6 });
    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.045, 0.85, 10), wood); barrel.position.y = 0.45; barrel.castShadow = true; g.add(barrel);
    var handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8), wood); handle.position.y = -0.15; g.add(handle);
    var knob = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8), wood); knob.position.y = -0.33; g.add(knob);
    var tape = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 })); tape.position.y = -0.1; g.add(tape);
    g.userData.baseY = RING_FLOOR_Y;
    return g;
  }
  function createLadderMesh() {
    var g = new THREE.Group();
    var metal = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.75, roughness: 0.3 });
    var railGeo = new THREE.BoxGeometry(0.08, 2.6, 0.14);
    [-0.35, 0.35].forEach(function (x) { var rail = new THREE.Mesh(railGeo, metal); rail.position.set(x, 1.3, 0); rail.castShadow = true; g.add(rail); });
    for (var i = 0; i < 7; i++) { var rung = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.12), metal); rung.position.set(0, 0.3 + i * 0.36, 0); rung.castShadow = true; g.add(rung); }
    g.rotation.x = -0.12; // leaned look when placed
    g.userData.baseY = RING_FLOOR_Y;
    return g;
  }

  /* ---------------- Input (controller) ---------------- */
  function createController(rig, input) {
    return {
      rig: rig, input: input, facing: 0, isOutside: false, wasMoving: false,
      update: function (dt, cam) {
        var i = this.input;
        var fwd = new THREE.Vector3(); cam.getWorldDirection(fwd); fwd.y = 0;
        if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize();
        var right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
        var move = new THREE.Vector3();
        if (i.forward) move.add(fwd); if (i.backward) move.sub(fwd); if (i.left) move.sub(right); if (i.right) move.add(right);
        var moving = move.lengthSq() > 1e-4; if (moving) move.normalize();
        var sprint = i.sprint;
        var speed = sprint ? SPRINT_SPEED : WALK_SPEED;
        var pos = this.rig.root.position;
        this.isOutside = Math.abs(pos.x) > RING_HALF || Math.abs(pos.z) > RING_HALF;
        /* Outside the ring now uses the same walk/sprint speeds as inside instead
           of being locked to the old flat OUTSIDE_SPEED crawl. */
        if (moving) { this.rig.root.position.addScaledVector(move, speed * dt); this.facing = lerpAngle(this.facing, Math.atan2(move.x, move.z), 1 - Math.pow(0.0001, dt)); this.rig.root.rotation.y = this.facing; }
        this.wasMoving = moving;
        return { moving: moving, sprint: sprint, outside: this.isOutside, moveVec: move };
      }
    };
  }

  /* ---------------- AI personalities ---------------- */
  /* Drives the shared `keys` object that the real input also uses. */
  function createAIInput(fighter, difficulty, keys) {
    var diffMap = {
      easy: { reactionDelay: 1.0, reversalChance: 0.05, mashRate: 3.2, grappleAggression: 0.2, sprintChance: 0.1, decisionJitter: 0.4 },
      normal: { reactionDelay: 0.55, reversalChance: 0.25, mashRate: 6.5, grappleAggression: 0.5, sprintChance: 0.4, decisionJitter: 0.2 },
      hard: { reactionDelay: 0.18, reversalChance: 0.65, mashRate: 15, grappleAggression: 0.9, sprintChance: 0.85, decisionJitter: 0.03 }
    };
    var p = diffMap[difficulty] || diffMap.normal;
    var style = (fighter.config && fighter.config.ai && fighter.config.ai.style) || 'allrounder';
    var aggression = (fighter.config && fighter.config.ai && fighter.config.ai.aggression != null) ? fighter.config.ai.aggression : 0.5;
    var aerialPref = (fighter.config && fighter.config.ai && fighter.config.ai.aerial != null) ? fighter.config.ai.aerial : 0.3;
    var pre = fighter.isP1 ? 'AI1_' : 'AI2_';
    var codes = { up: pre + 'Up', down: pre + 'Down', left: pre + 'Left', right: pre + 'Right', sprint: pre + 'Sprint', punch: pre + 'Punch', grapple: pre + 'Grapple', finisher: pre + 'Finisher', interact: pre + 'Interact' };
    function clearAIKeys() { for (var k in codes) keys[codes[k]] = false; }
    var decisionTimer = 0, mashTimer = 0, wanderTimer = 0, reversalAttempted = false, climbCooldown = 0, weaponCooldown = 0, easyChillTimer = 0;

    function update(d) {
      clearAIKeys();
      if (!fighter.opponent) return;
      var me = fighter, opp = fighter.opponent;
      decisionTimer -= d; mashTimer -= d; wanderTimer -= d; climbCooldown -= d; weaponCooldown -= d; easyChillTimer -= d;
      if (me.state !== 'grappled') reversalAttempted = false;
      /* Easy AI quirk: after landing a 4-hit combo, it backs off and takes a
         breather instead of immediately going for the pin. Keeps easy mode
         from feeling relentless even though the base stats are already soft. */
      if (difficulty === 'easy' && easyChillTimer <= 0 && (me.comboStreak || 0) >= 4) { me.comboStreak = 0; easyChillTimer = 2.0; }
      if (easyChillTimer > 0) {
        var away = new THREE.Vector3().subVectors(me.rig.root.position, opp.rig.root.position); away.y = 0;
        if (away.lengthSq() > 1e-4) {
          var cfE = new THREE.Vector3(); me._camera.getWorldDirection(cfE); cfE.y = 0; cfE.normalize();
          var crE = new THREE.Vector3().crossVectors(cfE, new THREE.Vector3(0, 1, 0)).normalize();
          var fDE = away.clone().normalize().dot(cfE), rDE = away.clone().normalize().dot(crE);
          if (fDE > 0.3) keys[codes.up] = true; else if (fDE < -0.3) keys[codes.down] = true;
          if (rDE > 0.3) keys[codes.right] = true; else if (rDE < -0.3) keys[codes.left] = true;
        }
        return;
      }

      var to = new THREE.Vector3().subVectors(opp.rig.root.position, me.rig.root.position); to.y = 0;
      var dist = to.length();
      var dir = dist > 0.01 ? to.clone().normalize() : new THREE.Vector3(0, 0, 1);
      var cf = new THREE.Vector3(); me._camera.getWorldDirection(cf); cf.y = 0; cf.normalize();
      var cr = new THREE.Vector3().crossVectors(cf, new THREE.Vector3(0, 1, 0)).normalize();
      var fD = dir.dot(cf), rD = dir.dot(cr);

      function moveToward() { if (fD > 0.3) keys[codes.up] = true; else if (fD < -0.3) keys[codes.down] = true; if (rD > 0.3) keys[codes.right] = true; else if (rD < -0.3) keys[codes.left] = true; }

      // Style modifiers: brawlers rush & sprint; high-flyers sprint and dive a lot; methodical paces.
      var effectiveGrapple = p.grappleAggression * (style === 'brawler' ? 1.3 : style === 'methodical' ? 0.7 : 1.0);
      var effectiveSprint = style === 'brawler' ? Math.min(1, p.sprintChance + 0.3) : p.sprintChance;
      var wantAerial = aerialPref > 0.5 && climbCooldown <= 0;

      if (wanderTimer > 0) { if (Math.random() > 0.5) keys[codes.left] = true; else keys[codes.right] = true; return; }

      switch (me.state) {
        case 'idle': case 'walking':
          if (opp.state === 'downed' || opp.state === 'fainted') {
            if (me.finisherReady && dist < GRAPPLE_RANGE * 1.3 && decisionTimer <= 0) { keys[codes.finisher] = true; decisionTimer = 1.0; }
            else if (dist > GRAPPLE_RANGE * 1.2) { moveToward(); if (Math.random() < effectiveSprint) keys[codes.sprint] = true; }
            else if (decisionTimer <= 0) { keys[codes.grapple] = true; decisionTimer = 0.8 + p.decisionJitter; } // pin
          } else if (opp.state === 'climbing' || opp.state === 'diving') {
            // try to catch / reposition
            if (fD > 0.3) keys[codes.down] = true; else if (fD < -0.3) keys[codes.up] = true;
            if (rD > 0.3) keys[codes.left] = true; else if (rD < -0.3) keys[codes.right] = true;
          } else {
            // Grab a nearby weapon if aggressive and unarmed (brawlers love weapons)
            if (!me.holdingWeapon && weaponCooldown <= 0 && aggression > 0.6 && Math.random() < 0.02) {
              keys[codes.interact] = true; weaponCooldown = 2.0; decisionTimer = 0.3; break;
            }
            // Aerial: climb a corner and dive when opponent is mid-ring
            if (wantAerial && dist > 4 && dist < 9 && opp.state !== 'downed' && Math.random() < 0.015) {
              // go to nearest corner
              moveToward(); if (Math.random() < 0.3) { keys[codes.interact] = true; } climbCooldown = 4.0; break;
            }
            if (me.finisherReady && dist < GRAPPLE_RANGE * 1.4 && decisionTimer <= 0) { keys[codes.finisher] = true; decisionTimer = 1.2; }
            else if (dist > PUNCH_RANGE * 0.9) { moveToward(); if (Math.random() < effectiveSprint) keys[codes.sprint] = true; }
            else if (decisionTimer <= 0) {
              if (Math.random() < p.decisionJitter * 0.5) { wanderTimer = 0.4 + Math.random() * 0.4; }
              else { keys[codes.punch] = true; decisionTimer = p.reactionDelay + Math.random() * 0.15; if (dist < GRAPPLE_RANGE && Math.random() < effectiveGrapple) { keys[codes.grapple] = true; decisionTimer += 0.4; } }
            }
          }
          break;
        case 'grappled':
          if (me.stateTimer > 0.05 && me.stateTimer < REVERSAL_WINDOW && !reversalAttempted) {
            if (Math.random() < p.reversalChance) { keys[codes.grapple] = true; reversalAttempted = true; }
          }
          break;
        case 'pinned': case 'pinning':
          if (mashTimer <= 0) { keys[codes.punch] = true; mashTimer = 1.0 / p.mashRate; }
          break;
        case 'outside':
          if (decisionTimer <= 0) { keys[codes.interact] = true; decisionTimer = 1.0; }
          break;
        case 'climbing':
          if (me.stateTimer >= CORNER_CLIMB_DURATION && decisionTimer <= 0) { keys[codes.punch] = true; decisionTimer = 1.0; }
          break;
      }
    }

    var inputProxy = {
      update: update,
      get forward() { return keys[codes.up]; }, get backward() { return keys[codes.down]; }, get left() { return keys[codes.left]; }, get right() { return keys[codes.right]; },
      get sprint() { return keys[codes.sprint]; }, get punch() { return keys[codes.punch]; }, get grapple() { return keys[codes.grapple]; },
      get finisher() { return keys[codes.finisher]; }, get interact() { return keys[codes.interact]; },
      get punchCode() { return codes.punch; }, get grappleCode() { return codes.grapple; }, get finisherCode() { return codes.finisher; }, get interactCode() { return codes.interact; }
    };
    return inputProxy;
  }

  /* ---------------- Menu music ---------------- */
  /* One random track plays in the menus. We remember which track AND its
     playback position in sessionStorage so moving between menu pages resumes
     seamlessly (no cutoff, no resync). */
  var MUSIC_TRACK_KEY = "kke_music_track_v44";
  var MUSIC_TIME_KEY = "kke_music_time_v44";
  var menuMusic = null;
  function pickTrack() {
    var t = null;
    try { t = sessionStorage.getItem(MUSIC_TRACK_KEY); } catch (e) {}
    if (!t || MENU_TRACKS.indexOf(t) < 0) { t = MENU_TRACKS[Math.floor(Math.random() * MENU_TRACKS.length)]; try { sessionStorage.setItem(MUSIC_TRACK_KEY, t); } catch (e) {} }
    return t;
  }
  function savePlaybackTime() {
    if (menuMusic && !menuMusic.paused) {
      try { sessionStorage.setItem(MUSIC_TIME_KEY, String(menuMusic.currentTime)); } catch (e) {}
    }
  }
  function getSavedTime() {
    try { var v = sessionStorage.getItem(MUSIC_TIME_KEY); return v ? parseFloat(v) : 0; } catch (e) { return 0; }
  }
  function startMenuMusic(enabled, volume) {
    if (!enabled) return;
    if (menuMusic && !menuMusic.paused) return;
    try {
      var url = pickTrack();
      var savedTime = getSavedTime();
      var a = new Audio(url); a.loop = true; a.volume = volume != null ? volume : 0.45;
      if (savedTime > 0.5) a.currentTime = savedTime;
      a.play().then(function () { menuMusic = a; }).catch(function () { menuMusic = null; });
    } catch (e) { menuMusic = null; }
  }
  function stopMenuMusic() {
    savePlaybackTime();
    if (menuMusic) { try { menuMusic.pause(); } catch (e) {} menuMusic = null; }
  }
  /* Save position periodically so a tab-close or accidental navigation preserves it. */
  global.addEventListener('beforeunload', savePlaybackTime);
  /* Unlock audio on first user gesture (autoplay policy). */
  var audioUnlocked = false;
  function unlockAudio() { if (audioUnlocked) return; audioUnlocked = true; try { var ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) {} }
  global.addEventListener('pointerdown', unlockAudio, { once: true });
  global.addEventListener('keydown', unlockAudio, { once: true });

  /* ---------------- Mobile detection ----------------
     Checks the settings override first (force on/off from the settings page);
     falls back to real auto-detection (touch capability + small screen) when
     left on "auto". Every page calls this same function, so the override just
     works everywhere without per-page wiring. */
  function isMobile() {
    try {
      var s = loadSave();
      if (s.mobileModeOverride === 'on') return true;
      if (s.mobileModeOverride === 'off') return false;
    } catch (e) {}
    var touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    var small = window.innerWidth < 900;
    return touch && small;
  }

  /* ---------------- Custom wrestlers (shared) ---------------- */
  var customWrestlers = [];
  function refreshCustomWrestlers() { var s = loadSave(); customWrestlers = s.customWrestlers || []; }
  refreshCustomWrestlers();

  /* ---------------- Public API ---------------- */
  global.KKE = {
    THREE: THREE,
    // constants
    RING_HALF: RING_HALF, RING_FLOOR_Y: RING_FLOOR_Y, WALK_SPEED: WALK_SPEED, SPRINT_SPEED: SPRINT_SPEED, OUTSIDE_SPEED: OUTSIDE_SPEED,
    PUNCH_DURATION: PUNCH_DURATION, PUNCH_RANGE: PUNCH_RANGE, PUNCH_DAMAGE: PUNCH_DAMAGE, GRAPPLE_RANGE: GRAPPLE_RANGE, HITSTUN_DURATION: HITSTUN_DURATION,
    FINISHER_DAMAGE: FINISHER_DAMAGE, REVERSAL_WINDOW: REVERSAL_WINDOW, GRAPPLE_HOLD_TIME: GRAPPLE_HOLD_TIME, ARENA_LIMIT: ARENA_LIMIT, KNOCKDOWN_DAMAGE_THRESHOLD: KNOCKDOWN_DAMAGE_THRESHOLD,
    DOWNED_DURATION: DOWNED_DURATION, POST_HEIGHT: POST_HEIGHT, CORNER_CLIMB_DURATION: CORNER_CLIMB_DURATION, CORNER_INTERACT_RADIUS: CORNER_INTERACT_RADIUS,
    DIVE_DURATION: DIVE_DURATION, DIVE_DAMAGE: DIVE_DAMAGE, DIVE_HIT_RANGE: DIVE_HIT_RANGE, MISSED_DIVE_DURATION: MISSED_DIVE_DURATION, ENTERING_DURATION: ENTERING_DURATION,
    PIN_DURATION: PIN_DURATION, FAINT_DURATION: FAINT_DURATION, ROPE_CLIMB_DURATION: ROPE_CLIMB_DURATION, ROPE_JUMP_DURATION: ROPE_JUMP_DURATION, ROPE_INTERACT_DIST: ROPE_INTERACT_DIST,
    CONTROLS_FADE_DELAY: CONTROLS_FADE_DELAY, WEAPON_PICKUP_RANGE: WEAPON_PICKUP_RANGE, TABLE_SLAM_RANGE: TABLE_SLAM_RANGE, DIVE_TABLE_CRASH_RANGE: DIVE_TABLE_CRASH_RANGE, TABLE_RESPAWN_DELAY: TABLE_RESPAWN_DELAY,
    STICK_DEADZONE: STICK_DEADZONE, COMBAT_START_P1: COMBAT_START_P1, COMBAT_START_P2: COMBAT_START_P2, COMBAT_START_MULTI: COMBAT_START_MULTI,
    ENTRANCE_SPAWN_HOLD: ENTRANCE_SPAWN_HOLD, ENTRANCE_CAM_PAN: ENTRANCE_CAM_PAN, ENTRANCE_POSE: ENTRANCE_POSE, ENTRANCE_CLIMB: ENTRANCE_CLIMB, ENTRANCE_TRANSITION: ENTRANCE_TRANSITION,
    MUSIC_TRACKS: MUSIC_TRACKS, MENU_TRACKS: MENU_TRACKS,
    // save
    SAVE_KEY: SAVE_KEY, loadSave: loadSave, persistSave: persistSave,
    // match handoff
    writeMatch: writeMatch, readMatch: readMatch, clearMatch: clearMatch,
    // textures
    createDenimTexture: createDenimTexture, createLuchadorTexture: createLuchadorTexture, createIslandPrintTexture: createIslandPrintTexture,
    createMaskTexture: createMaskTexture, createPatternTexture: createPatternTexture, createTribalTattooTexture: createTribalTattooTexture,
    // roster
    presetWrestlers: presetWrestlers, getFullRoster: getFullRoster, getRandomWrestlerConfig: getRandomWrestlerConfig,
    // body/builder
    BODY_TYPES: BODY_TYPES, hexToNum: hexToNum, builderConfigToWrestlerConfig: builderConfigToWrestlerConfig,
    // rig
    createWrestler: createWrestler, solveTwoBoneIK: solveTwoBoneIK, resetLimb: resetLimb, lerpAngle: lerpAngle,
    // poses
    poseIdle: poseIdle, poseWalk: poseWalk, poseStance: poseStance, poseHitstun: poseHitstun, poseDowned: poseDowned, poseFainted: poseFainted,
    poseClimbing: poseClimbing, posePerched: posePerched, poseDiving: poseDiving, posePinning: posePinning, posePinned: posePinned,
    poseEntering: poseEntering, poseEntranceIdle: poseEntranceIdle, poseHoldingTable: poseHoldingTable, poseRopeClimb: poseRopeClimb, poseRopeJump: poseRopeJump, easeInOutCubic: easeInOutCubic,
    // arena
    buildRing: buildRing, buildBarricades: buildBarricades, buildEntranceArea: buildEntranceArea, buildCrowd: buildCrowd, createKKEEmblem: createKKEEmblem,
    // weapons
    createChairMesh: createChairMesh, createTableMesh: createTableMesh, createBrokenTableMesh: createBrokenTableMesh, createKendoMesh: createKendoMesh,
    createBatMesh: createBatMesh, createLadderMesh: createLadderMesh,
    // input
    createController: createController, createAIInput: createAIInput,
    // music
    startMenuMusic: startMenuMusic, stopMenuMusic: stopMenuMusic, unlockAudio: unlockAudio,
    // util
    isMobile: isMobile, refreshCustomWrestlers: refreshCustomWrestlers, customWrestlers: customWrestlers
  };
})(window);
