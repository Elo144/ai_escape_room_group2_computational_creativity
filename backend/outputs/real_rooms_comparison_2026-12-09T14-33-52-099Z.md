# Our rooms vs real escape rooms (KAN-159)

Real data: 2017 Escape Room Enthusiast Survey (250 players; Nicholson's 33 puzzle types) and 5,212 real venue names (TripAdvisor, 2019).
Ours: 40 different puzzles the AI wrote, from outputs/.

## Theme
| | Real rooms | Ours |
|---|---|---|
| Zombie / virus / lab / outbreak | 39 venue names; Zombie is theme 23 of 25 by preference, Science is 3 | Zombie outbreak, science lab, cure |
| Jungle, Amazon, Brazil, Antarctica, cure, fungus | 0 venue names | Brazil rainforest lab, Antarctic lab, fungal cure |

The genre is familiar (players know what a zombie lab is), but our settings appear in none of the 5,212 real venue names.

## Puzzle types (Nicholson's categories, rank 1 = least often seen in real rooms)
| Puzzle type | Real rank (of 33) | Our puzzles using it |
|---|---|---|
| Temperature | 2 | 7 (18%) |
| Research using information sources | 6 | 36 (90%) |
| Searching for objects in images | 15 | 1 (3%) |
| Abstract logic (e.g. sudoku) | 16 | 2 (5%) |
| Ciphers without a key (e.g. letter substitution) | 17 | 4 (10%) |
| Pattern identification | 21 | 14 (35%) |
| Symbol substitution with a key | 23 | 21 (53%) |
| Riddles | 26 | 2 (5%) |
| Logic puzzles | 27 | 6 (15%) |
| Counting | 28 | 9 (23%) |
| Algebra and other mathematics | 29 | 11 (28%) |
| Noticing something obvious in the room | 30 | 29 (73%) |
| Searching for physical objects hidden in the room | 31 | 13 (33%) |

- 36 of 40 puzzles (90%) use at least one type from the rarest third of real rooms (rank 1-11).
- Without "Research using information sources" (reading logs and reports, which almost every digital room does), 7 of 40 (18%) still use a rare type, mainly Temperature (rank 2): the Antarctica vault code is the freezer set point.
- Our puzzles mix 3.9 types on average, in 28 different combinations.
- We use 13 of the 21 types a digital room can use. The other 12 (taste, smell, rope, agility...) need a physical room.

Tagging is done with keyword rules, so it is an estimate, not a hand count.
