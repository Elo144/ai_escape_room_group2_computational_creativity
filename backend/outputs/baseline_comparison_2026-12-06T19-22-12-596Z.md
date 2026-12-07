# KAN-133: Baseline comparison (6 runs)

Same room for both methods in every run, scored by the same evaluator and checks.

| Measure | Baseline (simple prompt, no evaluator) | Full system |
|---|---|---|
| Logical (avg /5) | 5.00 | 5.00 |
| Solvable (avg /5) | 4.33 | 5.00 |
| Difficulty (avg /5) | 3.67 | 4.50 |
| On theme (avg /5) | 5.00 | 5.00 |
| **Total (avg /20)** | **18.00** | **19.50** |
| Evaluator pass rate | 83% | 100% |
| Clues written on objects | 100% | 100% |
| Clues on visible objects | 100% | 100% |
| **Fully playable** (all 3 checks) | **83%** | **100%** |
| Novelty (avg /5) | 1.83 | 2.17 |
| Value (avg /5) | 3.33 | 3.33 |
| Surprise (avg /5) | 1.50 | 1.67 |
| **Creativity overall (avg /5)** | **2.23** | **2.38** |
| Different answers across runs | 6 of 6 | 6 of 6 |

Head-to-head (creativity judge, full system vs baseline on the same room): better 2, similar 2, worse 1.

## Per run

| Run | Room | Difficulty | Baseline total | Baseline playable | Baseline creativity | Full total | Full playable | Full creativity | Full vs baseline | Full attempts |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Brazil (easy-bio) | Easy | 17/20 | Yes | 2.7 | 20/20 | Yes | 3 | better | 1 |
| 2 | Antarctica (ice-easy-4) | Easy | 19/20 | Yes | 3 | 20/20 | Yes | 3 | better | 1 |
| 3 | Brazil (medium-ser) | Medium | 19/20 | Yes | 1.7 | 19/20 | Yes | 2.3 | worse | 1 |
| 4 | Antarctica (ice-medium-1) | Medium | 19/20 | Yes | 1.7 | 19/20 | Yes | 1.3 | similar | 1 |
| 5 | Brazil (hard-spo) | Hard | 19/20 | Yes | 2.3 | 20/20 | Yes | 3 | - | 1 |
| 6 | Antarctica (ice-hard-2) | Hard | 15/20 | No | 2 | 19/20 | Yes | 1.7 | similar | 1 |