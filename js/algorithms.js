/* Scheduling algorithms. Pure functions, no DOM access.
 * Input:  procs = [{pid, at, bt}]  (integers)
 * Output: { gantt: [{pid, start, end}], results: [{pid, at, bt, ct, tat, wt}], avgTat, avgWt }
 * Idle time is a gantt entry with pid === "IDLE". Results keep input order. */
(function (root) {                                                   // wrap in a function so variables stay private
  'use strict';                                                      // enables stricter JS error checking

  function pushSeg(gantt, pid, start, end) {                         // adds a block to the gantt chart
    var last = gantt[gantt.length - 1];                              // gets the most recent gantt block
    if (last && last.pid === pid && last.end === start) last.end = end; // same process continuing, so extend the block
    else gantt.push({ pid: pid, start: start, end: end });           // otherwise start a new block
  }

  // Finalize results and averages from gantt and completion times.
  function finish(procs, gantt, ct) {
    var results = procs.map(function (p) {                           // builds one result row per process, in input order
      var c = ct[p.pid], tat = c - p.at;                             // completion time, and turnaround = CT - AT
      return { pid: p.pid, at: p.at, bt: p.bt, ct: c, tat: tat, wt: tat - p.bt }; // waiting time = TAT - BT
    });
    var n = results.length || 1;                                     // process count (1 avoids dividing by zero)
    var sum = function (k) { return results.reduce(function (s, r) { return s + r[k]; }, 0); }; // adds up one column
    return { gantt: gantt, results: results, avgTat: sum('tat') / n, avgWt: sum('wt') / n }; // returns everything with averages
  }

  // Shared non-preemptive loop; pick() chooses from the ready list.
  function nonPreemptive(procs, pick) {
    var pending = procs.map(function (p, i) { return { p: p, i: i }; }); // processes not yet run, with their input index
    var gantt = [], ct = {}, time = 0;                               // chart blocks, completion times, current clock
    while (pending.length) {                                         // keep going until every process has run
      var ready = pending.filter(function (x) { return x.p.at <= time; });       // finds the processes that have arrived
      if (!ready.length) {           // add an idle block and jump to the next arrival
        var next = Math.min.apply(null, pending.map(function (x) { return x.p.at; })); // earliest upcoming arrival time
        pushSeg(gantt, 'IDLE', time, next);                          // CPU sits idle until then
        time = next;                                                 // move the clock forward
        continue;                                                    // check the ready list again
      }
      var chosen = pick(ready);     // picks one process, and it runs until it finishes
      pushSeg(gantt, chosen.p.pid, time, time + chosen.p.bt);        // adds its full burst to the chart
      time += chosen.p.bt;                                           // clock advances by its burst time
      ct[chosen.p.pid] = time;                                       // records when it completed
      pending.splice(pending.indexOf(chosen), 1);                    // removes it from the pending list
    }
    return finish(procs, gantt, ct);                                 // compute metrics and return
  }

  // First Come First Served. Ties go to earlier arrival, then input order.
  function fcfs(procs) {
    return nonPreemptive(procs, function (ready) {                   // uses the shared loop with an FCFS picker
      return ready.reduce(function (a, b) {                          // compares ready processes pairwise
        return (b.p.at < a.p.at || (b.p.at === a.p.at && b.i < a.i)) ? b : a; // keep the one that arrived first
      });
    });
  }

  // Shortest Job First. Ties go to earlier arrival, then input order.
  function sjf(procs) {
    return nonPreemptive(procs, function (ready) {                   // uses the shared loop with an SJF picker
      return ready.reduce(function (a, b) {                          // compares ready processes pairwise
        if (b.p.bt !== a.p.bt) return b.p.bt < a.p.bt ? b : a;       // shorter burst time wins
        if (b.p.at !== a.p.at) return b.p.at < a.p.at ? b : a;       // tie: earlier arrival wins
        return b.i < a.i ? b : a;                                    // still tied: earlier input row wins
      });
    });
  }

  // Round Robin. New arrivals are queued before a preempted process is re-queued.
  function rr(procs, quantum) {
    var order = procs.map(function (p, i) { return { p: p, i: i, rem: p.bt }; }) // wraps each process with its remaining time
      .sort(function (a, b) { return a.p.at - b.p.at || a.i - b.i; }); // sorts by arrival, then input order
    var gantt = [], ct = {}, queue = [], time = 0, nextIdx = 0, done = 0; // state: chart, completions, ready queue, clock, next arrival, finished count

    function admit() {                                               // moves newly arrived processes into the queue
      while (nextIdx < order.length && order[nextIdx].p.at <= time) queue.push(order[nextIdx++]); // enqueue everything arrived by now
    }

    while (done < order.length) {                                    // loop until all processes finish
      admit();                                                       // bring in any new arrivals
      if (!queue.length) {                                           // nothing ready, so the CPU is idle
        var t = order[nextIdx].p.at;                                 // time of the next arrival
        pushSeg(gantt, 'IDLE', time, t);                             // record idle block until then
        time = t;                                                    // jump the clock forward
        continue;                                                    // retry with the new arrival
      }
      // RR QUEUE LOOP
      var cur = queue.shift();                                       // takes the process at the front of the queue
      var slice = Math.min(quantum, cur.rem);                        // runs for one quantum or less if it finishes sooner
      pushSeg(gantt, cur.p.pid, time, time + slice);                 // adds this slice to the chart
      time += slice;                                                 // clock advances by the slice
      cur.rem -= slice;                                              // reduces its remaining burst
      admit();                                                       // arrivals during the slice go in before re-queuing
      if (cur.rem > 0) queue.push(cur);                              // not finished: back of the queue
      else { ct[cur.p.pid] = time; done++; }                         // finished: record completion time
      // RR QUEUE LOOP END
    }
    return finish(procs, gantt, ct);                                 // compute metrics and return
  }

  function run(algo, procs, quantum) {                               // entry point that dispatches by algorithm name
    if (algo === 'FCFS') return fcfs(procs);                         // First Come First Served
    if (algo === 'SJF') return sjf(procs);                           // Shortest Job First
    if (algo === 'RR') return rr(procs, quantum);                    // Round Robin with the given quantum
    throw new Error('Unknown algorithm: ' + algo);                   // anything else is an error
  }

  var api = { fcfs: fcfs, sjf: sjf, rr: rr, run: run }; // public functions
  if (typeof module !== 'undefined' && module.exports) module.exports = api; // export for Node (e.g. tests/backend)
  else root.Scheduler = api;                                         // in the browser, expose as window.Scheduler
})(typeof window !== 'undefined' ? window : this);                   // pass the global object in
