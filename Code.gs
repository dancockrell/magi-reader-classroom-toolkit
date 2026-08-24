/**
 * ============================================================
 *  ILLUSTRATED READER — CLASSROOM BACKEND
 *  Receives quiz results, written answers and QR attendance
 *  check-ins, and maintains a gradebook.
 *
 *  SETUP (once):
 *    1. Extensions > Apps Script in a new Google Sheet
 *    2. Paste this file, Save
 *    3. Run  setupWorkbook   (authorise when asked)
 *    4. Deploy > New deployment > Web app
 *         Execute as: Me
 *         Who has access: Anyone
 *    5. Copy the /exec URL into the reader's CONFIG.API_URL
 *       and into the QR generator page.
 * ============================================================
 */

var SHEETS = {
  SETUP:      'Setup',
  ROSTER:     'Roster',
  ASSIGNMENTS:'Assignments',
  WEIGHTS:    'Weights',
  SCORES:     'Scores',
  GRADEBOOK:  'Gradebook',
  ATTEND:     'Attendance',
  ATTEND_SUM: 'AttendanceSummary',
  SUBMISSIONS:'Submissions',
  QUIZ_DETAIL:'QuizDetail',
  WRITTEN:    'WrittenAnswers'
};

var BAND_COLORS = { high:'#d9ead3', mid:'#fff2cc', low:'#f4cccc' };
var BAND_LABEL  = { high:'Strong',  mid:'Partial', low:'Thin'    };

function ss(){ return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet(name){
  var s = ss().getSheetByName(name);
  if(!s) s = ss().insertSheet(name);
  return s;
}
function prop(key, dflt){
  var s = sheet(SHEETS.SETUP);
  var v = s.getRange('B:B').getValues();
  var k = s.getRange('A:A').getValues();
  for(var i=0;i<k.length;i++){
    if(String(k[i][0]).trim().toLowerCase() === String(key).toLowerCase()) return v[i][0];
  }
  return dflt;
}
function todayStr(tz){
  return Utilities.formatDate(new Date(), tz || prop('Timezone','Asia/Seoul'), 'yyyy-MM-dd');
}

/* ============================================================
   MENU
   ============================================================ */
function onOpen(){
  SpreadsheetApp.getUi().createMenu('Classroom')
    .addItem('Set up / repair workbook', 'setupWorkbook')
    .addItem('Rebuild Scores + Gradebook', 'rebuildAll')
    .addItem('Rebuild attendance summary', 'rebuildAttendanceSummary')
    .addSeparator()
    .addItem('Who has not handed this in?', 'whoIsMissing')
    .addItem('Anything worth a look?', 'integrityReport')
    .addSeparator()
    .addItem('Import a class list (paste)', 'importRoster')
    .addItem('Give everyone a student number', 'assignStudentNumbers')
    .addItem('Print the sign-in numbers', 'showSignInNumbers')
    .addItem('Copy a class into a new one', 'duplicateClass')
    .addItem('Activate / archive a whole class', 'setClassActive')
    .addSeparator()
    .addItem('Mark a whole class present today', 'markWholeClassPresent')
    .addItem('Add sample roster (Korean names)', 'addSampleRoster')
    .addItem('Show today\'s check-in links', 'showCheckinLinks')
    .addToUi();
}

/* ============================================================
   SETUP — creates every tab with headers and sane defaults
   ============================================================ */
function setupWorkbook(){
  var s;

  /* ---- Setup ---- */
  s = sheet(SHEETS.SETUP);
  if(s.getLastRow() < 2){
    s.getRange(1,1,12,2).setValues([
      ['Key','Value'],
      ['Term','2026 Autumn'],
      ['Timezone','Asia/Seoul'],
      ['Classes','1-A,1-B,2-A,2-B,3-A'],
      ['CheckinSecret','change-this-to-anything-secret'],
      ['CheckinWindowMinutes','120'],
      ['LateAfterMinutes','15'],
      ['AttendanceCountsToGrade','TRUE'],
      ['PassMark','60'],
      ['','' ],
      ['Days per week — set one row per class below',''],
      ['','']
    ]);
    s.getRange('A1:B1').setFontWeight('bold').setBackground('#efefef');
    s.getRange(13,1,6,2).setValues([
      ['Class','DaysPerWeek'],
      ['1-A',3],['1-B',3],['2-A',5],['2-B',2],['3-A',1]
    ]);
    s.getRange('A13:B13').setFontWeight('bold').setBackground('#efefef');
    s.setColumnWidth(1,300); s.setColumnWidth(2,320);
    s.getRange('A1').setNote('Edit Values in column B. Classes is a comma separated list.');
  }

  /* ---- Roster ---- */
  s = sheet(SHEETS.ROSTER);
  if(s.getLastRow() < 1){
    s.getRange(1,1,1,7).setValues([['StudentID','StudentNo','Class','Nickname','RealName','Active','Notes']]);
    s.getRange(1,1,1,7).setFontWeight('bold').setBackground('#efefef');
    s.setFrozenRows(1);
    s.getRange('F2:F').insertCheckboxes();
    s.setColumnWidths(1,7,130);
    s.getRange('B1').setNote('The number students type to sign in. Use your school IDs, or run '+
      'Classroom > Give everyone a student number to fill the blanks.');
  }

  /* ---- Weights (edit these; they drive the whole grade) ---- */
  s = sheet(SHEETS.WEIGHTS);
  if(s.getLastRow() < 1){
    s.getRange(1,1,8,3).setValues([
      ['Category','Weight %','Notes'],
      ['Attendance',10,'Filled from the Attendance tab'],
      ['Participation',10,'Manual'],
      ['Homework',20,'Any assignment with Category = Homework'],
      ['Quiz',20,'Reader Reading-2 quizzes land here'],
      ['Written',10,'Reader Reading-3 written answers land here'],
      ['Midterm',15,'Category = Midterm'],
      ['Final',15,'Category = Final']
    ]);
    s.getRange(1,1,1,3).setFontWeight('bold').setBackground('#efefef');
    s.getRange('B9').setFormula('=SUM(B2:B8)');
    s.getRange('A9').setValue('TOTAL (must be 100)').setFontWeight('bold');
    s.getRange('B9').setFontWeight('bold');
    s.getRange('B10').setFormula('=IF(B9=100,"OK","⚠ weights do not add to 100")');
    s.setColumnWidth(1,160); s.setColumnWidth(3,380);
  }

  /* ---- Assignments register ---- */
  s = sheet(SHEETS.ASSIGNMENTS);
  if(s.getLastRow() < 1){
    s.getRange(1,1,1,7).setValues([[
      'AssignmentID','Title','Category','MaxPoints','Term','Include','Source'
    ]]);
    s.getRange(1,1,1,7).setFontWeight('bold').setBackground('#efefef');
    s.setFrozenRows(1);
    s.getRange(2,1,2,7).setValues([
      ['RAVEN-Q','The Raven — Reading 2 Quiz','Quiz',100,'2026 Autumn',true,'reader'],
      ['RAVEN-W','The Raven — Reading 3 Written','Written',100,'2026 Autumn',true,'reader']
    ]);
    s.getRange('F2:F').insertCheckboxes();
    s.setColumnWidths(1,7,150);
    s.getRange('A1').setNote(
      'Add a row to add an assignment. Untick Include to drop it from the grade without deleting the data. '+
      'Category must match a row on the Weights tab.');
  }

  /* ---- Attendance log ---- */
  s = sheet(SHEETS.ATTEND);
  if(s.getLastRow() < 1){
    s.getRange(1,1,1,9).setValues([[
      'Timestamp','Date','Class','StudentID','StudentNo','Nickname','RealName','Status','Method'
    ]]);
    s.getRange(1,1,1,9).setFontWeight('bold').setBackground('#efefef');
    s.setFrozenRows(1);
    s.setColumnWidths(1,9,130);
  }

  /* ---- Submissions ---- */
  s = sheet(SHEETS.SUBMISSIONS);
  if(s.getLastRow() < 1){
    s.getRange(1,1,1,16).setValues([[
      'Timestamp','StudentNo','Class','Nickname','RealName','Assignment','AssignmentID','Type',
      'Score','Total','Percent','MinutesSpent','MinutesReading','Rushed','Verified','AttemptID'
    ]]);
    s.getRange(1,1,1,16).setFontWeight('bold').setBackground('#efefef');
    s.setFrozenRows(1);
    s.setColumnWidths(1,16,120);
    s.getRange('N1').setNote('Segments the student left in under 12 seconds. A long list usually '+
      'means they clicked through rather than read.');
    s.getRange('O1').setNote('FALSE means they typed their own name instead of being found by number '+
      '— worth a glance before you trust it.');
  }

  /* ---- Quiz detail ---- */
  s = sheet(SHEETS.QUIZ_DETAIL);
  if(s.getLastRow() < 1){
    s.getRange(1,1,1,11).setValues([[
      'Timestamp','StudentNo','Class','Nickname','RealName','Segment','Kind','Question',
      'TheirAnswer','CorrectAnswer','Right?'
    ]]);
    s.getRange(1,1,1,11).setFontWeight('bold').setBackground('#efefef');
    s.setFrozenRows(1);
    s.setColumnWidth(8,320); s.setColumnWidth(9,240); s.setColumnWidth(10,240);
  }

  /* ---- Written answers: the fast-grading view ---- */
  s = sheet(SHEETS.WRITTEN);
  if(s.getLastRow() < 1){
    s.getRange(1,1,1,15).setValues([[
      'Timestamp','StudentNo','Class','Nickname','RealName','Segment','Question','Answer',
      'Ideas found','Ideas missed','Coverage %','Band','How sure','Seconds','Teacher mark'
    ]]);
    s.getRange(1,1,1,15).setFontWeight('bold').setBackground('#efefef');
    s.getRange('M1').setNote('What the student said about their own answer: 1 guessing, '+
      '2 fairly sure, 3 confident. Confident and wrong is the one worth talking about.');
    s.setFrozenRows(1);
    s.setColumnWidth(7,260); s.setColumnWidth(8,460);
    s.setColumnWidth(9,220); s.setColumnWidth(10,220);
    s.getRange('H:H').setWrap(true).setVerticalAlignment('top');
    s.getRange('A1').setNote(
      'Answer text has the matched key ideas bolded. Band colours the row: '+
      'green = most key ideas present, amber = some, red = few. '+
      'Type your own mark in "Teacher mark" — that is the one the gradebook uses if present.');
  }

  rebuildScores();
  rebuildGradebook();
  rebuildAttendanceSummary();
  SpreadsheetApp.getUi().alert('Workbook ready.\n\nNext: Deploy > New deployment > Web app, then paste the /exec URL into the reader and the QR page.');
}

/* ============================================================
   WEB ENDPOINTS
   ============================================================ */
function doPost(e){
  var out = {status:'ok'};
  try{
    var body = JSON.parse(e.postData.contents);
    if(body.type === 'attendance')        out = recordAttendance(body);
    else if(body.type === 'quiz')         out = recordQuiz(body);
    else if(body.type === 'short_answer') out = recordWritten(body);
    else out = {status:'error', message:'unknown type: '+body.type};
  }catch(err){
    out = {status:'error', message:String(err)};
  }
  return ContentService.createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

/* GET serves the phone check-in page that the QR points at */
function doGet(e){
  var p = (e && e.parameter) || {};
  if(p.page === 'roster'){
    return ContentService.createTextOutput(JSON.stringify(rosterFor(p.class||'')))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if(p.page === 'lookup'){
    return ContentService.createTextOutput(JSON.stringify(lookupStudent(p.class||'', p.no||'')))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var t = HtmlService.createTemplateFromFile('Checkin');
  t.klass  = p['class'] || '';
  t.token  = p.t || '';
  t.period = p.p || '1';
  return t.evaluate()
    .setTitle('Class check-in')
    .addMetaTag('viewport','width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function rosterFor(klass){
  var s = sheet(SHEETS.ROSTER);
  if(s.getLastRow() < 2) return [];
  var v = s.getRange(2,1,s.getLastRow()-1,6).getValues();
  var out = [];
  for(var i=0;i<v.length;i++){
    if(String(v[i][2]).trim() !== String(klass).trim()) continue;
    if(v[i][5] === false) continue;
    out.push({id:v[i][0], studentNo:String(v[i][1]||''), nickname:v[i][3], realName:v[i][4]});
  }
  out.sort(function(a,b){ return String(a.nickname).localeCompare(String(b.nickname)); });
  return out;
}

/** Look a student up by the number they typed. The reader shows the name back
 *  to them for confirmation, which is what stops thirty students signing in as
 *  each other for a laugh. */
function lookupStudent(klass, no){
  var s = sheet(SHEETS.ROSTER);
  if(s.getLastRow() < 2) return {found:false};
  var want = String(no||'').trim().replace(/^0+/,'');
  if(!want) return {found:false};
  var v = s.getRange(2,1,s.getLastRow()-1,6).getValues();
  for(var i=0;i<v.length;i++){
    if(v[i][5] === false) continue;
    var have = String(v[i][1]||'').trim().replace(/^0+/,'');
    if(have !== want) continue;
    if(klass && String(v[i][2]).trim() !== String(klass).trim()) continue;
    return {found:true, id:v[i][0], studentNo:String(v[i][1]),
            className:String(v[i][2]), nickname:v[i][3], realName:v[i][4]};
  }
  return {found:false};
}

/** Fill in any blank student numbers. Existing ones are never touched. */
function assignStudentNumbers(){
  var ui=SpreadsheetApp.getUi(), s=sheet(SHEETS.ROSTER);
  if(s.getLastRow()<2){ ui.alert('No students yet.'); return; }
  var v=s.getRange(2,1,s.getLastRow()-1,6).getValues();
  var used={}, perClass={};
  v.forEach(function(r){ if(r[1]) used[String(r[1]).trim()]=true; });
  var filled=0;
  for(var i=0;i<v.length;i++){
    if(String(v[i][1]||'').trim()) continue;
    var klass=String(v[i][2]||'X').trim();
    perClass[klass]=(perClass[klass]||0);
    var no;
    do{
      perClass[klass]++;
      no = klass.replace(/[^0-9A-Za-z]/g,'') + ('00'+perClass[klass]).slice(-2);
    } while(used[no]);
    used[no]=true;
    s.getRange(i+2,2).setValue(no);
    filled++;
  }
  rebuildAll();
  ui.alert(filled?('Gave '+filled+' students a number.\n\nThey sign in with it — print the list '+
    'or read them out once.'):'Everyone already had a number.');
}

/* ---- light anti-sharing token: valid for the current window only ---- */
function makeToken(klass, period, dateStr){
  var secret = String(prop('CheckinSecret','change-me'));
  var raw = [secret, klass, period, dateStr].join('|');
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw);
  var hex = bytes.map(function(b){ return ('0'+(b & 0xFF).toString(16)).slice(-2); }).join('');
  return hex.substring(0,10);
}
function tokenValid(klass, period, token){
  if(!token) return false;
  return token === makeToken(klass, period, todayStr());
}
/** Called from the QR page so the teacher never types a token by hand. */
function getTodayToken(klass, period){
  return makeToken(klass, period || '1', todayStr());
}
function showCheckinLinks(){
  var url = ScriptApp.getService().getUrl();
  var classes = String(prop('Classes','1-A')).split(',');
  var d = todayStr();
  var lines = ['Check-in links for '+d, ''];
  classes.forEach(function(c){
    c = c.trim(); if(!c) return;
    lines.push(c + ':  ' + url + '?class=' + encodeURIComponent(c) +
               '&p=1&t=' + makeToken(c,'1',d));
  });
  lines.push('', 'These change every day. Paste one into the QR page, or use the QR page\'s own generator.');
  SpreadsheetApp.getUi().alert(lines.join('\n'));
}

/* ============================================================
   RECORDERS
   ============================================================ */
function recordAttendance(b){
  var klass  = String(b.className||'').trim();
  var period = String(b.period||'1');
  if(!tokenValid(klass, period, b.token)){
    return {status:'error', message:'This check-in code has expired. Ask your teacher for today\'s code.'};
  }
  var d  = todayStr();
  var tz = prop('Timezone','Asia/Seoul');
  var now = new Date();

  var s = sheet(SHEETS.ATTEND);
  /* one check-in per student per class per day */
  if(s.getLastRow() > 1){
    var v = s.getRange(2,2,s.getLastRow()-1,3).getValues(); // Date, Class, StudentID
    for(var i=0;i<v.length;i++){
      if(String(v[i][0]) === d && String(v[i][1]) === klass && String(v[i][2]) === String(b.studentId)){
        return {status:'ok', already:true, message:'You are already checked in today.'};
      }
    }
  }
  var lateAfter = Number(prop('LateAfterMinutes',15));
  var startedAt = b.classStartMinutes;   /* optional, minutes past midnight */
  var status = 'Present';
  if(startedAt != null){
    var mins = now.getHours()*60 + now.getMinutes();
    if(mins - Number(startedAt) > lateAfter) status = 'Late';
  }
  s.appendRow([now, d, klass, b.studentId, b.studentNo||'', b.nickname, b.realName, status, b.method||'QR']);
  return {status:'ok', recorded:status, message:'Checked in — '+status+'.'};
}

function findAssignmentId(title, type){
  var s = sheet(SHEETS.ASSIGNMENTS);
  if(s.getLastRow() > 1){
    var v = s.getRange(2,1,s.getLastRow()-1,7).getValues();
    for(var i=0;i<v.length;i++){
      if(String(v[i][1]).trim() === String(title).trim()) return v[i][0];
    }
  }
  /* auto-register anything new the reader sends, so a new book pack just works */
  var id = (type === 'quiz' ? 'Q-' : 'W-') + Utilities.formatDate(new Date(),'GMT','yyyyMMddHHmmss');
  s.appendRow([id, title, (type==='quiz'?'Quiz':'Written'), 100, prop('Term',''), true, 'reader']);
  return id;
}

/** A student who submits twice replaces their earlier row rather than adding
 *  a second one, so the teacher never has to work out which is current. */
function replaceAttempt(sh, attemptId, cols){
  if(!attemptId || sh.getLastRow()<2) return false;
  var col = cols;
  var v = sh.getRange(2,col,sh.getLastRow()-1,1).getValues();
  for(var i=v.length-1;i>=0;i--){
    if(String(v[i][0])===String(attemptId)){ sh.deleteRow(i+2); return true; }
  }
  return false;
}

function recordQuiz(b){
  var aid = findAssignmentId(b.assignment, 'quiz');
  var now = new Date();
  var sub = sheet(SHEETS.SUBMISSIONS);
  replaceAttempt(sub, b.attemptId, 16);
  sub.appendRow([
    now, b.studentNo||'', b.className, b.nickname, b.realName, b.assignment, aid, 'quiz',
    b.score, b.totalItems, b.percent, b.minutesSpent,
    Math.round((b.secondsOnTask||0)/60), (b.rushedSegments||[]).join(' '),
    b.verified===false?false:true, b.attemptId||''
  ]);
  var qs = sheet(SHEETS.QUIZ_DETAIL);
  (b.items||[]).forEach(function(it){
    qs.appendRow([now, b.studentNo||'', b.className, b.nickname, b.realName, it.segment,
                  it.kind||'check', it.question,
                  it.chosenText, it.correctText, it.isCorrect ? 'Y' : 'N']);
  });
  colourQuizDetail();
  return {status:'ok', recorded:'quiz', score:b.score, of:b.totalItems};
}

function recordWritten(b){
  var aid = findAssignmentId(b.assignment, 'written');
  var now = new Date();
  var items = b.items||[];
  var covSum = 0;
  items.forEach(function(it){
    var tot = (it.keywords||[]).length || 1;
    covSum += Math.round(((it.keywordsHit||[]).length / tot) * 100);
  });
  var avgCov = items.length ? Math.round(covSum/items.length) : 0;

  var sub = sheet(SHEETS.SUBMISSIONS);
  replaceAttempt(sub, b.attemptId, 16);
  sub.appendRow([
    now, b.studentNo||'', b.className, b.nickname, b.realName, b.assignment, aid, 'written',
    '', items.length, avgCov, b.minutesSpent,
    Math.round((b.secondsOnTask||0)/60), (b.rushedSegments||[]).join(' '),
    b.verified===false?false:true, b.attemptId||''
  ]);

  var ws = sheet(SHEETS.WRITTEN);
  items.forEach(function(it){
    var hit = it.keywordsHit || [];
    var all = it.keywords || [];
    var missed = all.filter(function(k){ return hit.indexOf(k) < 0; });
    var pct = all.length ? Math.round(hit.length/all.length*100) : 0;
    var band = pct >= 67 ? 'high' : pct >= 34 ? 'mid' : 'low';
    var row = ws.getLastRow()+1;
    var sure = ['','guessing','fairly sure','confident'][it.confidence||0] || '';
    ws.appendRow([now, b.studentNo||'', b.className, b.nickname, b.realName, it.segment,
                  it.question, it.answer, hit.join(', '), missed.join(', '), pct,
                  BAND_LABEL[band], sure, it.secondsOnSegment||'', '']);
    ws.getRange(row,1,1,15).setBackground(BAND_COLORS[band]);
    highlightMatches(ws.getRange(row,8), it.answer, hit);
    /* confident but thin is the combination worth a teacher's eye */
    if((it.confidence||0)>=3 && band==='low') ws.getRange(row,13).setFontColor('#a94a44').setFontWeight('bold');
  });
  return {status:'ok', recorded:'written', answers:items.length, coverage:avgCov};
}

/** Bold every matched key idea inside the student's answer, so a teacher
 *  can see at a glance which ideas are actually present. */
function highlightMatches(range, text, terms){
  if(!text) return;
  try{
    var b = SpreadsheetApp.newRichTextValue().setText(text);
    var bold = SpreadsheetApp.newTextStyle().setBold(true).setForegroundColor('#1a5c1a').build();
    var lower = text.toLowerCase();
    (terms||[]).forEach(function(t){
      var needle = String(t).toLowerCase();
      var from = 0, at;
      while((at = lower.indexOf(needle, from)) > -1){
        b.setTextStyle(at, Math.min(at+needle.length+2, text.length), bold);
        from = at + needle.length;
      }
    });
    range.setRichTextValue(b.build());
  }catch(err){ /* rich text is a nicety; never fail a submission over it */ }
}

function colourQuizDetail(){
  var s = sheet(SHEETS.QUIZ_DETAIL);
  var n = s.getLastRow()-1; if(n < 1) return;
  var v = s.getRange(2,11,n,1).getValues();
  var bg = v.map(function(r){ return [ r[0]==='Y' ? '#d9ead3' : '#f4cccc' ]; });
  s.getRange(2,11,n,1).setBackgrounds(bg);
}

/* ============================================================
   GRADEBOOK
   Scores    = students x assignments, auto-filled, teacher-editable
   Gradebook = weighted + unweighted totals, driven by Weights
   ============================================================ */
function rebuildAll(){
  rebuildScores();
  rebuildAttendanceSummary();
  rebuildGradebook();
  SpreadsheetApp.getActive().toast('Scores, attendance and gradebook rebuilt.');
}

function activeAssignments(){
  var s = sheet(SHEETS.ASSIGNMENTS);
  if(s.getLastRow() < 2) return [];
  return s.getRange(2,1,s.getLastRow()-1,7).getValues()
    .filter(function(r){ return r[0] && r[5] !== false; })
    .map(function(r){ return {id:r[0], title:r[1], cat:r[2], max:Number(r[3])||100}; });
}
function rosterAll(){
  var s = sheet(SHEETS.ROSTER);
  if(s.getLastRow() < 2) return [];
  return s.getRange(2,1,s.getLastRow()-1,6).getValues()
    .filter(function(r){ return r[0] && r[5] !== false; })
    .map(function(r){ return {id:r[0], no:String(r[1]||''), klass:r[2], nick:r[3], real:r[4]}; });
}

/** Best percent per student per assignment, from Submissions. */
function submissionIndex(){
  var s = sheet(SHEETS.SUBMISSIONS);
  var idx = {};
  if(s.getLastRow() < 2) return idx;
  var v = s.getRange(2,1,s.getLastRow()-1,16).getValues();
  v.forEach(function(r){
    var key = [r[2], r[3], r[6]].join('||');   // class || nickname || assignmentId
    var pct = Number(r[10]);
    if(isNaN(pct)) return;
    if(idx[key] == null || pct > idx[key]) idx[key] = pct;
  });
  return idx;
}

function rebuildScores(){
  var s = sheet(SHEETS.SCORES);
  var roster = rosterAll(), asg = activeAssignments(), idx = submissionIndex();

  /* preserve any manual overrides the teacher has typed */
  var manual = {};
  if(s.getLastRow() > 1 && s.getLastColumn() > 4){
    var old = s.getDataRange().getValues();
    var oldHead = old[0];
    for(var r=1;r<old.length;r++){
      for(var c=4;c<oldHead.length;c++){
        var v = old[r][c];
        if(v !== '' && v != null) manual[[old[r][3], old[r][1], oldHead[c]].join('||')] = v;
      }
    }
  }
  s.clear();
  var head = ['StudentID','Nickname','RealName','Class'].concat(asg.map(function(a){ return a.id; }));
  var rows = [head];
  var titles = ['','','',''].concat(asg.map(function(a){ return a.title; }));
  rows.push(titles);
  roster.forEach(function(st){
    var row = [st.id, st.nick, st.real, st.klass];
    asg.forEach(function(a){
      var key = [st.klass, st.nick, a.id].join('||');
      var mkey= [st.klass, st.nick, a.id].join('||');
      var v = manual[mkey];
      if(v == null) v = idx[key];
      row.push(v == null ? '' : v);
    });
    rows.push(row);
  });
  s.getRange(1,1,rows.length,head.length).setValues(rows);
  s.getRange(1,1,1,head.length).setFontWeight('bold').setBackground('#efefef');
  s.getRange(2,1,1,head.length).setFontStyle('italic').setFontSize(9).setBackground('#f8f8f8');
  s.setFrozenRows(2); s.setFrozenColumns(4);
  s.getRange(1,1).setNote('Values are percentages (0-100). Auto-filled from Submissions; '+
    'type over any cell to override — your value is kept on the next rebuild.');
}

function rebuildGradebook(){
  var s = sheet(SHEETS.GRADEBOOK);
  var roster = rosterAll(), asg = activeAssignments();
  var wsheet = sheet(SHEETS.WEIGHTS);
  var wrows = wsheet.getLastRow() > 1 ? wsheet.getRange(2,1,wsheet.getLastRow()-1,2).getValues() : [];
  var cats = wrows.filter(function(r){ return r[0] && String(r[0]).indexOf('TOTAL') < 0; })
                  .map(function(r){ return {name:String(r[0]), w:Number(r[1])||0}; });

  s.clear();
  var head = ['StudentID','Nickname','RealName','Class']
    .concat(cats.map(function(c){ return c.name+' %'; }))
    .concat(['Weighted total','Unweighted mean','Letter','Pass?']);
  var rows = [head];

  roster.forEach(function(st, i){
    var r = st.id ? [st.id, st.nick, st.real, st.klass] : [];
    var rowNum = i + 2;
    cats.forEach(function(c){
      if(c.name === 'Attendance'){
        r.push('=IFERROR(VLOOKUP($A'+rowNum+',\''+SHEETS.ATTEND_SUM+'\'!$A:$G,7,FALSE),"")');
      } else {
        var ids = asg.filter(function(a){ return a.cat === c.name; }).map(function(a){ return a.id; });
        if(!ids.length){ r.push(''); return; }
        var refs = ids.map(function(id){
          return 'IFERROR(INDEX(\''+SHEETS.SCORES+'\'!$E:$ZZ,MATCH($A'+rowNum+',\''+SHEETS.SCORES+'\'!$A:$A,0),'+
                 'MATCH("'+id+'",\''+SHEETS.SCORES+'\'!$E$1:$ZZ$1,0)),"")';
        });
        r.push('=IFERROR(AVERAGE(FILTER({'+refs.join(';')+'},{'+refs.join(';')+'}<>"")),"")');
      }
    });
    var firstCat = 5, lastCat = 4 + cats.length;
    var L = function(n){ return columnLetter(n); };
    var wparts = cats.map(function(c,ci){
      return 'IF('+L(firstCat+ci)+rowNum+'<>"",'+L(firstCat+ci)+rowNum+'*'+(c.w/100)+',0)';
    });
    var wdenom = cats.map(function(c,ci){
      return 'IF('+L(firstCat+ci)+rowNum+'<>"",'+(c.w/100)+',0)';
    });
    r.push('=IFERROR(ROUND(('+wparts.join('+')+')/('+wdenom.join('+')+'),1),"")');
    r.push('=IFERROR(ROUND(AVERAGE('+L(firstCat)+rowNum+':'+L(lastCat)+rowNum+'),1),"")');
    var wcol = L(lastCat+1);
    r.push('=IFERROR(IFS('+wcol+rowNum+'>=90,"A",'+wcol+rowNum+'>=80,"B",'+wcol+rowNum+'>=70,"C",'+
           wcol+rowNum+'>=60,"D",TRUE,"F"),"")');
    r.push('=IF('+wcol+rowNum+'="","",IF('+wcol+rowNum+'>='+SHEETS.SETUP+'!$B$9,"Pass","Fail"))');
    rows.push(r);
  });

  if(rows.length === 1) rows.push(new Array(head.length).fill(''));
  s.getRange(1,1,rows.length,head.length).setValues(rows);
  s.getRange(1,1,1,head.length).setFontWeight('bold').setBackground('#efefef');
  s.setFrozenRows(1); s.setFrozenColumns(4);
  var wcolNum = 4 + cats.length + 1;
  if(rows.length > 1){
    s.getRange(2,wcolNum,rows.length-1,1).setFontWeight('bold');
  }
  s.getRange(1,1).setNote('Everything here is a formula. Change a weight on the Weights tab, '+
    'or tick/untick Include on the Assignments tab, and this updates by itself. '+
    'Run Classroom > Rebuild after adding students or assignments.');
}

function columnLetter(n){
  var s = '';
  while(n > 0){ var m = (n-1) % 26; s = String.fromCharCode(65+m) + s; n = Math.floor((n-m)/26); }
  return s;
}

/* ============================================================
   ATTENDANCE SUMMARY
   Expected sessions come from the per-class DaysPerWeek table
   on the Setup tab, so a 1-day-a-week class is not punished
   against a 5-day-a-week one.
   ============================================================ */
function daysPerWeekMap(){
  var s = sheet(SHEETS.SETUP), m = {};
  var last = s.getLastRow();
  for(var r=1;r<=last;r++){
    var a = String(s.getRange(r,1).getValue()).trim();
    var b = s.getRange(r,2).getValue();
    if(a && !isNaN(Number(b)) && String(b)!=='' && a!=='PassMark' && a!=='CheckinWindowMinutes'
       && a!=='LateAfterMinutes' && a!=='DaysPerWeek' && a!=='Class'){
      if(/^[0-9]+$/.test(String(b)) && a.indexOf('-')>-1) m[a] = Number(b);
    }
  }
  return m;
}

function rebuildAttendanceSummary(){
  var s = sheet(SHEETS.ATTEND_SUM);
  var log = sheet(SHEETS.ATTEND);
  var roster = rosterAll();
  var dpw = daysPerWeekMap();

  var seen = {}, present = {}, late = {}, sessionsByClass = {};
  if(log.getLastRow() > 1){
    var v = log.getRange(2,2,log.getLastRow()-1,7).getValues(); // Date,Class,ID,No,Nick,Real,Status
    v.forEach(function(r){
      var d=String(r[0]), klass=String(r[1]), sid=String(r[2]), st=String(r[6]);
      sessionsByClass[klass] = sessionsByClass[klass] || {};
      sessionsByClass[klass][d] = true;
      var key = sid+'||'+klass;
      seen[key] = true;
      if(st === 'Late'){ late[key] = (late[key]||0)+1; present[key] = (present[key]||0)+1; }
      else            { present[key] = (present[key]||0)+1; }
    });
  }

  s.clear();
  var head = ['StudentID','Nickname','RealName','Class','Sessions held','Attended','Attendance %','Late count','Days/week'];
  var rows = [head];
  roster.forEach(function(st){
    var key = st.id+'||'+st.klass;
    var held = sessionsByClass[st.klass] ? Object.keys(sessionsByClass[st.klass]).length : 0;
    var att  = present[key] || 0;
    var pct  = held ? Math.round(att/held*100) : '';
    rows.push([st.id, st.nick, st.real, st.klass, held, att, pct, late[key]||0, dpw[st.klass]||'']);
  });
  if(rows.length === 1) rows.push(new Array(head.length).fill(''));
  s.getRange(1,1,rows.length,head.length).setValues(rows);
  s.getRange(1,1,1,head.length).setFontWeight('bold').setBackground('#efefef');
  s.setFrozenRows(1);
  s.getRange(1,1).setNote('"Sessions held" counts the distinct dates that class actually checked in, '+
    'so a class that meets once a week is measured against its own sessions.');
}

/* ============================================================
   SAMPLE ROSTER — Korean names, nickname + real name
   ============================================================ */
function addSampleRoster(){
  var s = sheet(SHEETS.ROSTER);
  var data = [
    ['1-A','Kevin','Kim Min-jun'],   ['1-A','Sally','Lee Seo-yeon'], ['1-A','Danny','Park Ji-ho'],
    ['1-A','Grace','Choi Ha-eun'],   ['1-A','Leo','Jung Do-yun'],    ['1-A','Mia','Kang Yu-jin'],
    ['1-A','Toby','Yoon Seo-jun'],   ['1-A','Ellie','Lim Na-eun'],   ['1-A','Chris','Han Tae-yang'],
    ['1-A','Jenny','Shin Ye-rin'],   ['1-A','Andy','Oh Jun-seo'],    ['1-A','Sophie','Seo Da-hyun'],
    ['1-A','Ryan','Hwang Min-seok'], ['1-A','Nina','Baek Su-ah'],    ['1-A','Peter','Moon Gun-woo'],

    ['1-B','Alex','Cho Hyun-woo'],   ['1-B','Lucy','Song Ji-woo'],   ['1-B','Sam','Jang Eun-ho'],
    ['1-B','Amy','Nam Chae-won'],    ['1-B','Eric','Ko Si-woo'],     ['1-B','Rosie','Yang Ha-rin'],
    ['1-B','Tom','Bae Jun-ho'],      ['1-B','Hana','Jo Ye-jin'],     ['1-B','Jake','Kwon Dong-hyun'],
    ['1-B','Cathy','Ahn So-hee'],    ['1-B','Louis','Ryu Kang-min'], ['1-B','Vera','Sim Ji-an'],
    ['1-B','Nate','Kim Woo-jin'],    ['1-B','Iris','Lee Da-eun'],    ['1-B','Oscar','Park Se-hun'],

    ['2-A','Bella','Jung Su-bin'],   ['2-A','Henry','Kim Tae-hyun'], ['2-A','Zoe','Lee Ji-min'],
    ['2-A','Max','Choi Yeon-woo'],   ['2-A','Lily','Han Seo-hyun'],  ['2-A','Owen','Yoo Jae-hyun'],
    ['2-A','Ruby','Shin Ah-rin'],    ['2-A','Ivan','Ha Min-gyu'],    ['2-A','Emma','Noh Ji-yu'],
    ['2-A','Felix','Gu Sang-hyun'],  ['2-A','Chloe','Jeon Yu-na'],   ['2-A','Aaron','Son Hyun-jin'],
    ['2-A','Daisy','Woo Chae-yeong'],['2-A','Kyle','Min Jae-won'],   ['2-A','Nora','Pyo Seo-a']
  ];
  var start = Math.max(2, s.getLastRow()+1);
  var seq = {};
  var rows = data.map(function(r,i){
    seq[r[0]] = (seq[r[0]]||0)+1;
    var no = r[0].replace(/[^0-9A-Za-z]/g,'') + ('00'+seq[r[0]]).slice(-2);
    return ['S'+String(1000+start+i), no, r[0], r[1], r[2], true, ''];
  });
  s.getRange(start,1,rows.length,7).setValues(rows);
  rebuildAll();
  SpreadsheetApp.getActive().toast(rows.length+' sample students added across 3 classes.');
}

/* ============================================================
   CALLED FROM THE CHECK-IN PAGE (google.script.run)
   ============================================================ */
function getRosterForClass(klass){ return rosterFor(klass); }
function lookupForCheckin(klass, no){ return lookupStudent(klass, no); }

function submitCheckin(payload){
  payload = payload || {};
  payload.type = 'attendance';
  var res = recordAttendance(payload);
  if(res.status === 'ok') rebuildAttendanceSummary();
  return res;
}

/* ============================================================
   SELF TEST — run this to prove the pipeline end to end
   without needing a phone or the reader.
   ============================================================ */
function selfTest(){
  var log = [];
  var d = todayStr();
  var tok = makeToken('1-A','1',d);
  log.push('token for 1-A today: '+tok);

  var a = recordAttendance({className:'1-A', period:'1', token:tok,
    studentId:'TEST-1', nickname:'TestKid', realName:'Test Student'});
  log.push('attendance -> '+JSON.stringify(a));

  var q = recordQuiz({
    assignment:'The Raven — Reading 2 Quiz', className:'1-A',
    nickname:'TestKid', realName:'Test Student',
    score:7, totalItems:8, percent:88, minutesSpent:14,
    items:[{segment:'A Weary Midnight', question:'Why is he awake?',
            chosenText:'He is reading because he is sad', correctText:'He is reading because he is sad',
            isCorrect:true}]
  });
  log.push('quiz -> '+JSON.stringify(q));

  var w = recordWritten({
    assignment:'The Raven — Reading 3 Written', className:'1-A',
    nickname:'TestKid', realName:'Test Student', minutesSpent:22,
    items:[{segment:'December, and a Name', question:'Explain the ghost image.',
            answer:'He sees shadows from the fire on the floor and it makes him think about death and Lenore.',
            keywords:['shadow','fire','death','lenore','memory'],
            keywordsHit:['shadow','fire','death','lenore']}]
  });
  log.push('written -> '+JSON.stringify(w));

  rebuildAll();
  log.push('rebuilt scores, attendance summary and gradebook');
  SpreadsheetApp.getUi().alert(log.join('\n\n'));
}

/* ============================================================
   ROSTER MANAGEMENT
   Classes change size constantly. These make that a paste,
   not an afternoon.
   ============================================================ */
function importRoster(){
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt('Import a class list',
    'Paste your students below, one per line.\n\n'+
    'Any of these work:\n'+
    '   Kevin, Kim Min-jun\n'+
    '   Kevin\tKim Min-jun\n'+
    '   1-A, Kevin, Kim Min-jun\n'+
    '   20413, 1-A, Kevin, Kim Min-jun     (school ID first)\n'+
    '   Kevin            (nickname only)\n\n'+
    'If you leave the number out, one is made up for you.\n'+
    'If you leave the class out, you will be asked for one.',
    ui.ButtonSet.OK_CANCEL);
  if(res.getSelectedButton() !== ui.Button.OK) return;

  var raw = String(res.getResponseText()||'').trim();
  if(!raw){ ui.alert('Nothing pasted.'); return; }

  var lines = raw.split(/[\r\n]+/).map(function(l){return l.trim()}).filter(String);
  var parsed = lines.map(function(l){
    var parts = l.split(/\t|,|;|\|/).map(function(x){return x.trim()}).filter(String);
    /* a leading run of digits is treated as the student number */
    var no = null;
    if(parts.length>=2 && /^[0-9]{2,10}$/.test(parts[0])){ no=parts.shift(); }
    if(parts.length >= 3) return {no:no, klass:parts[0], nick:parts[1], real:parts.slice(2).join(' ')};
    if(parts.length === 2) return {no:no, klass:null,     nick:parts[0], real:parts[1]};
    return {no:no, klass:null, nick:parts[0], real:parts[0]};
  });

  var needClass = parsed.some(function(p){ return !p.klass; });
  var klass = null;
  if(needClass){
    var cr = ui.prompt('Which class?',
      'These students go into which class?\n(existing: '+String(prop('Classes',''))+')',
      ui.ButtonSet.OK_CANCEL);
    if(cr.getSelectedButton() !== ui.Button.OK) return;
    klass = String(cr.getResponseText()||'').trim();
    if(!klass){ ui.alert('No class given — nothing imported.'); return; }
  }
  parsed.forEach(function(p){ if(!p.klass) p.klass = klass; });

  var target = klass || parsed[0].klass;
  var replace = ui.alert('Replace or add?',
    'Replace the existing list for '+target+', or add these to it?\n\n'+
    'YES = replace     NO = add to it',
    ui.ButtonSet.YES_NO_CANCEL);
  if(replace === ui.Button.CANCEL) return;

  var s = sheet(SHEETS.ROSTER);
  if(replace === ui.Button.YES){
    var classesTouched = {};
    parsed.forEach(function(p){ classesTouched[p.klass]=true; });
    if(s.getLastRow() > 1){
      var v = s.getRange(2,1,s.getLastRow()-1,7).getValues();
      for(var i=v.length-1; i>=0; i--){
        if(classesTouched[String(v[i][2])]) s.deleteRow(i+2);
      }
    }
  }

  var start = Math.max(2, s.getLastRow()+1);
  var stamp = new Date().getTime().toString(36).slice(-4);
  var seq={};
  var rows = parsed.map(function(p,i){
    seq[p.klass]=(seq[p.klass]||0)+1;
    var no = p.no || (p.klass.replace(/[^0-9A-Za-z]/g,'') + ('00'+seq[p.klass]).slice(-2));
    return ['S'+stamp+('000'+(i+1)).slice(-3), no, p.klass, p.nick, p.real, true, ''];
  });
  s.getRange(start,1,rows.length,7).setValues(rows);

  /* keep the Classes list on Setup in step */
  var known = String(prop('Classes','')).split(',').map(function(x){return x.trim()}).filter(String);
  parsed.forEach(function(p){ if(known.indexOf(p.klass)<0) known.push(p.klass); });
  var st = sheet(SHEETS.SETUP), k = st.getRange('A:A').getValues();
  for(var r=0;r<k.length;r++){
    if(String(k[r][0]).trim()==='Classes'){ st.getRange(r+1,2).setValue(known.join(',')); break; }
  }

  rebuildAll();
  ui.alert('Imported '+rows.length+' students into '+
           Object.keys(parsed.reduce(function(a,p){a[p.klass]=1;return a},{})).join(', ')+
           '.\n\nScores and Gradebook have been rebuilt.');
}

/** Tick/untick Active for a whole class in one go. */
function setClassActive(){
  var ui=SpreadsheetApp.getUi();
  var cr=ui.prompt('Activate or archive a class','Which class?',ui.ButtonSet.OK_CANCEL);
  if(cr.getSelectedButton()!==ui.Button.OK) return;
  var klass=String(cr.getResponseText()||'').trim();
  var on=ui.alert('Active?','YES = active (counted)\nNO = archived (kept, not counted)',ui.ButtonSet.YES_NO_CANCEL);
  if(on===ui.Button.CANCEL) return;
  var s=sheet(SHEETS.ROSTER), n=0;
  if(s.getLastRow()>1){
    var v=s.getRange(2,1,s.getLastRow()-1,6).getValues();
    for(var i=0;i<v.length;i++){
      if(String(v[i][2]).trim()===klass){ s.getRange(i+2,6).setValue(on===ui.Button.YES); n++; }
    }
  }
  rebuildAll();
  ui.alert(n+' students in '+klass+' set to '+(on===ui.Button.YES?'active':'archived')+'.');
}

/** Copy a class's students into a new class — for a new term or a split. */
function duplicateClass(){
  var ui=SpreadsheetApp.getUi();
  var a=ui.prompt('Copy a class','Copy FROM which class?',ui.ButtonSet.OK_CANCEL);
  if(a.getSelectedButton()!==ui.Button.OK) return;
  var b=ui.prompt('Copy a class','Copy INTO which new class name?',ui.ButtonSet.OK_CANCEL);
  if(b.getSelectedButton()!==ui.Button.OK) return;
  var from=String(a.getResponseText()||'').trim(), to=String(b.getResponseText()||'').trim();
  if(!from||!to) return;
  var s=sheet(SHEETS.ROSTER), out=[];
  if(s.getLastRow()>1){
    var v=s.getRange(2,1,s.getLastRow()-1,7).getValues();
    var stamp=new Date().getTime().toString(36).slice(-4);
    v.forEach(function(r,i){
      if(String(r[2]).trim()===from && r[5]!==false){
        var n=out.length+1;
        out.push(['S'+stamp+('000'+n).slice(-3),
                  to.replace(/[^0-9A-Za-z]/g,'')+('00'+n).slice(-2),
                  to, r[3], r[4], true, '']);
      }
    });
  }
  if(!out.length){ ui.alert('No active students found in '+from+'.'); return; }
  s.getRange(s.getLastRow()+1,1,out.length,7).setValues(out);
  rebuildAll();
  ui.alert('Copied '+out.length+' students from '+from+' into '+to+'.');
}

/** Roll-call fallback: mark everyone present for a class today, then untick the absent. */
function markWholeClassPresent(){
  var ui=SpreadsheetApp.getUi();
  var cr=ui.prompt('Mark a class present','Which class? (for today)',ui.ButtonSet.OK_CANCEL);
  if(cr.getSelectedButton()!==ui.Button.OK) return;
  var klass=String(cr.getResponseText()||'').trim();
  var list=rosterFor(klass);
  if(!list.length){ ui.alert('No students found for '+klass+'.'); return; }
  var d=todayStr(), now=new Date(), s=sheet(SHEETS.ATTEND), added=0;
  var seen={};
  if(s.getLastRow()>1){
    s.getRange(2,2,s.getLastRow()-1,3).getValues().forEach(function(r){
      if(String(r[0])===d && String(r[1])===klass) seen[String(r[2])]=true;
    });
  }
  list.forEach(function(st){
    if(seen[String(st.id)]) return;
    s.appendRow([now,d,klass,st.id,st.studentNo||'',st.nickname,st.realName,'Present','Manual']);
    added++;
  });
  rebuildAttendanceSummary();
  ui.alert('Marked '+added+' students present in '+klass+' for '+d+
           '.\n\nDelete the row for anyone who was absent.');
}

/** A printable list of who has which number, to hand out once. */
function showSignInNumbers(){
  var ui=SpreadsheetApp.getUi();
  var cr=ui.prompt('Sign-in numbers','Which class? (blank for all)',ui.ButtonSet.OK_CANCEL);
  if(cr.getSelectedButton()!==ui.Button.OK) return;
  var want=String(cr.getResponseText()||'').trim();
  var s=sheet(SHEETS.ROSTER);
  if(s.getLastRow()<2){ ui.alert('No students yet.'); return; }
  var v=s.getRange(2,1,s.getLastRow()-1,6).getValues();
  var lines=[], last='';
  v.filter(function(r){ return r[5]!==false && (!want || String(r[2]).trim()===want); })
   .sort(function(a,b){ return String(a[2]+a[3]).localeCompare(String(b[2]+b[3])); })
   .forEach(function(r){
     if(String(r[2])!==last){ last=String(r[2]); lines.push('', '— '+last+' —'); }
     lines.push('  '+String(r[1]||'(none)')+'   '+r[3]+'   ('+r[4]+')');
   });
  if(!lines.length){ ui.alert('Nobody found.'); return; }
  ui.alert('Sign-in numbers'+(want?' — '+want:''),
    lines.join('\n')+'\n\nStudents type their number into the reader and confirm their name.',
    ui.ButtonSet.OK);
}

/** Who has not handed this in? The question every teacher actually asks. */
function whoIsMissing(){
  var ui=SpreadsheetApp.getUi();
  var cr=ui.prompt('Who is missing?','Which assignment? (part of the title is enough)',
                   ui.ButtonSet.OK_CANCEL);
  if(cr.getSelectedButton()!==ui.Button.OK) return;
  var want=String(cr.getResponseText()||'').trim().toLowerCase();
  if(!want) return;
  var sub=sheet(SHEETS.SUBMISSIONS), got={};
  if(sub.getLastRow()>1){
    sub.getRange(2,1,sub.getLastRow()-1,16).getValues().forEach(function(r){
      if(String(r[5]).toLowerCase().indexOf(want)<0) return;
      got[String(r[2])+'||'+String(r[3])]=true;
    });
  }
  var missing=rosterAll().filter(function(st){ return !got[st.klass+'||'+st.nick]; });
  if(!missing.length){ ui.alert('Everyone has handed that in.'); return; }
  var byClass={};
  missing.forEach(function(st){ (byClass[st.klass]=byClass[st.klass]||[]).push(st.no+'  '+st.nick); });
  var out=[];
  Object.keys(byClass).sort().forEach(function(k){
    out.push('— '+k+' ('+byClass[k].length+') —'); out=out.concat(byClass[k].map(function(x){return '  '+x})); out.push('');
  });
  ui.alert('Still missing ('+missing.length+')', out.join('\n'), ui.ButtonSet.OK);
}

/** Flags worth a look before you trust the marks. */
function integrityReport(){
  var sub=sheet(SHEETS.SUBMISSIONS);
  if(sub.getLastRow()<2){ SpreadsheetApp.getUi().alert('No submissions yet.'); return; }
  var v=sub.getRange(2,1,sub.getLastRow()-1,16).getValues();
  var quick=[], unverified=[], rushed=[];
  v.forEach(function(r){
    var who=String(r[1]||'?')+' '+String(r[3]);
    var mins=Number(r[12])||0;
    if(mins>0 && mins<3) quick.push(who+' — '+mins+' min on '+r[5]);
    if(r[14]===false)    unverified.push(who+' — typed their own name');
    if(String(r[13]||'').trim()) rushed.push(who+' — raced through: '+r[13]);
  });
  var out=[];
  if(quick.length){ out.push('FINISHED VERY FAST'); out=out.concat(quick.map(function(x){return '  '+x})); out.push(''); }
  if(rushed.length){ out.push('SEGMENTS LEFT IN UNDER 12 SECONDS'); out=out.concat(rushed.map(function(x){return '  '+x})); out.push(''); }
  if(unverified.length){ out.push('NOT MATCHED TO A STUDENT NUMBER'); out=out.concat(unverified.map(function(x){return '  '+x})); out.push(''); }
  if(!out.length) out.push('Nothing looks odd.');
  out.push('', 'None of this is proof of anything. It is a list of things worth a second look.');
  SpreadsheetApp.getUi().alert('Worth a look', out.join('\n'), SpreadsheetApp.getUi().ButtonSet.OK);
}
