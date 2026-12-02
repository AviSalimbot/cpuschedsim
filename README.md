# CPUSchedSim

A CPU scheduling simulator that shows how different scheduling algorithms handle a set of processes. Users enter process details, run a selected algorithm, and view the results as a Gantt chart along with per-process and average performance metrics.

Developed as the final term project for CS 3104N (Group 11).

## Team

- Kiarra Ezrha Estrada
- Dimple Lavigne Salimbot

## Status

Foundation and design stage. The UI wireframe is complete, and the GitHub repository and base HTML/JS files are next.

## Features

- Input table for processes with Process ID, Arrival Time, Burst Time, and Priority (lower number = higher priority)
- Add, delete, and CSV upload of process rows
- Input validation with on-screen error messages (e.g., burst time must be greater than 0)
- Gantt chart visualization of the schedule, color-coded per process, showing idle time
- Performance metrics per process: Arrival Time (AT), Burst Time (BT), Priority (PR), Completion Time (CT), Turnaround Time (TAT), and Waiting Time (WT)
- Averages of TAT and WT across all processes

## Scheduling Algorithms

- First-Come, First-Served (FCFS), non-preemptive
- Shortest-Job-First (SJF), non-preemptive
- Priority, non-preemptive (lower number = higher priority; ties go to earlier arrival)
- Round Robin (RR), preemptive (requires a time quantum)

## Tech Stack

- HTML
- JavaScript
- CSS

## Task Delegation

- **Estrada:** UI design, input table, Gantt chart rendering, and input validation
- **Salimbot:** Core algorithm logic (FCFS, SJF, Priority, RR), ready queue management, and TAT/WT calculations
- **Both:** Testing the simulator together

## Getting Started

Setup instructions will be added once the base files are in place.

## Run

In the root folder, run 'open index.html'