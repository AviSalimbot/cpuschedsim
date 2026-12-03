/* UI: input table, validation, CSV upload, Gantt chart and metrics rendering. */
(function () {                                                       // wrap in a function so variables stay private
  'use strict';                                                      // enables stricter JS error checking
  var $ = function (id) { return document.getElementById(id); };    // shortcut for getting elements by id
  var tbody = document.querySelector('#input-table tbody');          // body of the process input table
  var PALETTE = ['#64b5f6', '#81c784', '#ffb74d', '#ba68c8', '#4db6ac', '#f06292', '#a1887f', '#9fa8da', '#dce775', '#ff8a65']; // gantt block colors
  var DEFAULTS = [['P1', 0, 3], ['P2', 5, 6], ['P3', 6, 2], ['P4', 7, 4], ['P5', 10, 3]]; // sample processes: [pid, arrival, burst]

  function addRow(pid, at, bt) {                                     // adds one editable row to the input table
    var tr = document.createElement('tr');                           // creates the new row
    var n = tbody.rows.length + 1;                                   // row number, used for the default PID
    var vals = [pid || 'P' + n, at === undefined ? '' : at, bt === undefined ? '' : bt]; // starting values, blank if not given
    vals.forEach(function (v, i) {                                   // one cell per value
      var td = document.createElement('td');                         // creates the cell
      var inp = document.createElement('input');                     // creates the input box
      inp.type = i === 0 ? 'text' : 'number';                        // PID is text, the rest are numbers
      if (i) { inp.min = i === 2 ? '1' : '0'; inp.step = '1'; }      // burst min 1, others min 0, whole numbers only
      inp.value = v;                                                 // fills in the starting value
      inp.setAttribute('aria-label', ['Process ID', 'Arrival time', 'Burst time'][i]); // label for screen readers
      td.appendChild(inp);                                           // puts the input in the cell
      tr.appendChild(td);                                            // puts the cell in the row
    });
    var td = document.createElement('td');                           // extra cell for the remove button
    var x = document.createElement('button');                        // creates the remove button
    x.className = 'x'; x.textContent = '×'; x.title = 'Remove this row'; x.setAttribute('aria-label', 'Remove row'); // styles it as an "×"
    x.onclick = function () { tr.remove(); };                        // clicking it deletes this row
    td.appendChild(x); tr.appendChild(td);                           // adds the button cell to the row
    tbody.appendChild(tr);                                           // adds the row to the table
  }

  function showErrors(errs) {                                        // displays validation messages
    var box = $('msg');                                              // the message area
    box.innerHTML = '';                                              // clears old messages
    errs.forEach(function (e) { var d = document.createElement('div'); d.textContent = e; box.appendChild(d); }); // one line per error
  }

  function isInt(s) { return /^\d+$/.test(String(s).trim()); }       // true if the value is a whole number 0 or more

  function readInput() {                                             // reads the table and validates every row
    var errs = [], procs = [], seen = {};                            // error list, valid processes, PIDs already used
    Array.prototype.forEach.call(tbody.rows, function (tr, i) {      // goes through each table row
      var inputs = tr.querySelectorAll('input');                     // the four inputs in this row
      var pid = inputs[0].value.trim(), at = inputs[1].value, bt = inputs[2].value, label = 'Row ' + (i + 1) + ': '; // raw values and an error prefix
      var bad = [false, false, false];                        // tracks which fields are invalid
      if (!pid) { errs.push(label + 'Process ID is required.'); bad[0] = true; } // PID can't be empty
      else if (pid.toUpperCase() === 'IDLE') { errs.push(label + '"IDLE" is reserved. Use another Process ID.'); bad[0] = true; } // IDLE is used for idle gantt blocks
      else if (seen[pid]) { errs.push(label + 'Process ID "' + pid + '" is already used.'); bad[0] = true; } // PIDs must be unique
      seen[pid] = true;                                              // remember this PID
      if (!isInt(at)) { errs.push(label + 'Arrival time must be a whole number, 0 or more.'); bad[1] = true; } // checks arrival time
      if (!isInt(bt) || Number(bt) <= 0) { errs.push(label + 'Burst time must be a whole number greater than 0.'); bad[2] = true; } // checks burst time
      inputs.forEach(function (el, k) { el.classList.toggle('bad', bad[k]); }); // highlights invalid fields in red
      if (bad.indexOf(true) < 0) procs.push({ pid: pid, at: Number(at), bt: Number(bt) }); // keep the row only if all fields are valid
    });
    if (!tbody.rows.length) errs.push('Add at least one process.'); // table can't be empty
    var q = $('quantum').value;                                      // time quantum input
    if ($('algo').value === 'RR' && (!isInt(q) || Number(q) <= 0)) errs.push('Time quantum must be a whole number greater than 0.'); // quantum only matters for RR
    return { procs: procs, errs: errs };                             // returns valid processes and any errors
  }

  function colorMap(procs) {                                         // assigns a color to each PID
    var m = {};                                                      // pid -> color
    procs.forEach(function (p, i) { m[p.pid] = PALETTE[i % PALETTE.length]; }); // cycles through the palette
    return m;                                                        // returns the map
  }

  function renderGantt(out, procs) {                                 // draws the gantt chart
    var g = $('gantt'), colors = colorMap(procs);                    // chart container and color lookup
    var total = out.gantt[out.gantt.length - 1].end;                 // end time of the whole schedule
    g.className = 'gantt'; g.innerHTML = '';                         // resets the chart
    out.gantt.forEach(function (s, i) {                              // one block per gantt segment
      var d = document.createElement('div');                         // creates the block
      d.className = 'seg' + (s.pid === 'IDLE' ? ' idle' : '');       // idle blocks get their own style
      d.style.flex = (s.end - s.start) + ' 0 0';                     // width is proportional to duration
      if (s.pid !== 'IDLE') d.style.background = colors[s.pid];      // colors the block by process
      d.textContent = s.pid;                                         // shows the PID inside the block
      d.title = s.pid + ': ' + s.start + ' to ' + s.end;             // tooltip with start and end time
      var t = document.createElement('span'); t.className = 't'; t.textContent = s.start; d.appendChild(t); // start time label under the block
      if (i === out.gantt.length - 1) {                              // last block also needs an end label
        var e = document.createElement('span'); e.className = 't end'; e.textContent = total; d.appendChild(e); // final end time label
      }
      g.appendChild(d);                                              // adds the block to the chart
    });
  }

  function renderMetrics(out) {                                      // fills the results table
    var tb = document.querySelector('#metrics tbody');               // body of the metrics table
    tb.innerHTML = '';                                               // clears old rows
    out.results.forEach(function (r) {                               // one row per process
      var tr = document.createElement('tr');                         // creates the row
      [r.pid, r.at, r.bt, r.ct, r.tat, r.wt].forEach(function (v) { // columns: PID, AT, BT, CT, TAT, WT
        var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); // adds each value as a cell
      });
      tb.appendChild(tr);                                            // adds the row to the table
    });
    var a = $('averages');                                           // the averages line
    a.hidden = false;                                                // makes it visible
    a.textContent = 'Average TAT: ' + out.avgTat.toFixed(2) + '   Average WT: ' + out.avgWt.toFixed(2); // shows averages to 2 decimals
  }

  function clearResults() {                                          // resets the output area to empty
    $('gantt').className = 'gantt empty';                            // empty-state style for the chart
    $('gantt').textContent = 'Run a simulation to see the schedule.'; // placeholder text
    document.querySelector('#metrics tbody').innerHTML = '<tr><td colspan="6" class="empty">No results yet.</td></tr>'; // placeholder row
    $('averages').hidden = true;                                     // hides the averages line
  }

  function parseCsv(text) {                                          // turns CSV text into rows of cells
    var rows = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean) // splits into lines, drops blank ones
      .map(function (l) { return l.split(',').map(function (c) { return c.trim(); }); }); // splits each line by commas
    if (rows.length && !isInt(rows[0][1] || '')) rows.shift(); // skip header
    return rows;                                                     // returns the data rows
  }

  // QUANTUM INPUT
  $('algo').onchange = function () {                                 // runs when the algorithm dropdown changes
    var rr = this.value === 'RR';                                    // true if Round Robin is selected
    $('quantum').disabled = !rr;                                     // quantum is only editable for RR
    if (!rr) $('quantum').value = '';                                // clears it for other algorithms
  };
  // QUANTUM INPUT END

  $('add').onclick = function () { addRow(); };                      // Add button: appends a blank row
  $('delete').onclick = function () { if (tbody.lastElementChild) tbody.lastElementChild.remove(); }; // Delete button: removes the last row
  $('upload').onclick = function () { $('csv').click(); };           // Upload button: opens the hidden file picker
  $('csv').onchange = function () {                                  // runs after a CSV file is chosen
    var file = this.files[0], input = this;                          // the chosen file and the file input
    if (!file) return;                                               // nothing chosen, do nothing
    var reader = new FileReader();                                   // reads the file in the browser
    reader.onload = function () {                                    // runs once the file is loaded
      var rows = parseCsv(String(reader.result));                    // parses the file content
      if (!rows.length) { showErrors(['The CSV file has no process rows. Use columns: Process ID, Arrival, Burst.']); } // empty file error
      else {
        tbody.innerHTML = '';                                        // clears the current table
        rows.forEach(function (r) { addRow(r[0], r[1], r[2]); }); // adds a row for each CSV line
        showErrors([]); clearResults();                              // clears old errors and results
      }
      input.value = '';                                              // resets the input so the same file can be re-uploaded
    };
    reader.readAsText(file);                                         // starts reading the file as text
  };

  // RUN
  $('run').onclick = function () {
    var r = readInput();                   // reads and checks the table
    showErrors(r.errs);                                              // shows any validation errors
    if (r.errs.length) { clearResults(); return; }                   // stop if anything is invalid
    var out = Scheduler.run($('algo').value, r.procs, Number($('quantum').value));     // sends processes to chosen algorithm
    renderGantt(out, r.procs);            // draws gantt chart
    renderMetrics(out);                   // shows metrics table
  };
  // RUN END

  // RESET
  $('reset').onclick = function () {
    tbody.innerHTML = '';                                            // clears the input table
    DEFAULTS.forEach(function (d) { addRow(d[0], d[1], d[2]); }); // refills it with the sample processes
    $('algo').value = 'FCFS'; $('algo').onchange();                  // resets algorithm to FCFS and updates the quantum box
    showErrors([]); clearResults();                                  // clears errors and results
  };
  // RESET END

  $('reset').onclick();                                              // load the defaults when the page opens
})();
