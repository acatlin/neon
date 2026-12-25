# Rubric: assignment 1, pool length

100 marks. Each row is marked on what was handed in. The same table appears on the course's
assignments page.

| Criterion | Marks | Full marks when |
| --- | --- | --- |
| **Migration** | 25 | A new file `0003_pool_length.sql` adds the column; existing swimmers get 25; a CHECK refuses nonsense lengths; `0001` and `0002` are unchanged; running `npm run db:migrate` twice applies it once |
| **Conversion** | 25 | `lengths` is in the tool contract; yards come from the talking swimmer's stored pool length; no tool argument, environment variable or constant carries the pool length; `raw_phrase` keeps the swimmer's words |
| **Tests** | 20 | At least three new tests pass with `npm test`: the default pool, another pool length, and a length the table refuses. `npm run check` passes |
| **Branch first** | 20 | `EVIDENCE.md` shows the migration list on a branch (three rows) and on production (two rows), with different endpoints, in that order. Two local folders instead of a branch: at most 10 |
| **Note to the customer** | 10 | `NOTE.md` says in plain words what changed, how to set a pool length, one thing that could go wrong, and how to undo it |
