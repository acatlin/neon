import { randomUUID } from 'node:crypto';
import { runTurn } from '@/lib/chat';
import { openDb } from '@/lib/connect';
import { databaseUrl } from '@/lib/env';
import { chooseModel } from '@/lib/model';
import { makeStore } from '@/lib/store';
import { loadLocalEnv, run } from './_env';

// One turn of conversation from the terminal:
//
//   npm run chat -- 1111 "I swam 2,000 yards today"
//
// The first argument is the swimmer's four-digit code. With
// SWIMBOT_MODEL=scripted the keyless stand-in answers; otherwise Claude does.

run(async () => {
  loadLocalEnv();
  const [code, text, requestId = randomUUID()] = process.argv.slice(2);
  if (!code || !text) throw new Error('Usage: npm run chat -- <code> "<message>" [request-id]');

  const db = await openDb(databaseUrl());
  try {
    const store = makeStore(db);
    const swimmer = await store.swimmerByCode(code);
    if (!swimmer) throw new Error(`No swimmer has the code ${code}.`);
    const { model, ask } = chooseModel();
    console.log(`${swimmer.name} > ${text}`);
    const turn = await runTurn({ ask, model, store, swimmer, text, requestId });
    for (const call of turn.calls) {
      console.log(`  tool ${call.name} ${JSON.stringify(call.input)}${call.isError ? '  -> error' : ''}`);
    }
    console.log(`swimbot (${model}) > ${turn.reply}`);
  } finally {
    await db.close();
  }
});
