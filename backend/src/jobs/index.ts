import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db,pool } from '../db/client.ts';
import { maintenanceRun } from '../modules/automation/service.ts';
import { closeDueAccounts } from '../modules/account/retention.ts';
import { runDiscovery,retryDiscoverySources } from '../modules/discovery/service.ts';
import { cleanup,consumeJobs,reconcileRecent } from './processor.ts';
const workerId=randomUUID();
async function heartbeat(){await db.execute(sql`INSERT INTO app.worker_heartbeats(id) VALUES(${workerId}) ON CONFLICT(id) DO UPDATE SET seen_at=now()`);}
let heartbeatTimer:ReturnType<typeof setInterval>|undefined;
let discoveryWork:Promise<unknown>|undefined;
let running = true;
process.on('SIGINT', () => { running = false; });
process.on('SIGTERM', () => { running = false; });
try {
  if(process.argv.includes('--help-only')) {
    // Explicit maintenance command: no emails, provider reconciliation or deletions.
    await heartbeat();
    heartbeatTimer=setInterval(()=>void heartbeat().catch(()=>undefined),15000);
    for(let batch=0;batch<100;batch++)if(await consumeJobs(true)===0)break;
  } else if (process.argv.includes('--discovery')) {
    console.log(await runDiscovery(true) ? 'Discovery check finished.' : 'A discovery run is already active.');
  } else {
    await heartbeat();
    heartbeatTimer=setInterval(()=>void heartbeat().catch(()=>console.error('Worker heartbeat unavailable.')),15000);
    let nextMaintenance = 0;
    do {
      await consumeJobs().catch(() => console.error('Job processing unavailable.'));
      if (Date.now() >= nextMaintenance) {
        nextMaintenance = Date.now()+300_000;
        // Discovery uses its own database lease and does not block receipt processing.
        if(!discoveryWork) {
          discoveryWork=maintenanceRun('discovery_scan',()=>runDiscovery()).catch(()=>console.error('Discovery unavailable.')).finally(()=>{discoveryWork=undefined;});
        }
        if(process.argv.includes('--once')) await discoveryWork;
        for(const [kind,work] of [['cleanup',cleanup],['reconciliation',reconcileRecent],['account_retention',closeDueAccounts],['discovery_retry',retryDiscoverySources]] as const)
          await maintenanceRun(kind,work).catch(()=>console.error('Maintenance unavailable.',kind));
      }
      if (process.argv.includes('--once')) break;
      await new Promise((resolve) => setTimeout(resolve,15000));
    } while (running);
  }
} finally {
  if(heartbeatTimer)clearInterval(heartbeatTimer);
  await discoveryWork;
  await db.execute(sql`DELETE FROM app.worker_heartbeats WHERE id=${workerId} OR seen_at<now()-interval '7 days'`).catch(()=>undefined);
  await pool.end();
}
