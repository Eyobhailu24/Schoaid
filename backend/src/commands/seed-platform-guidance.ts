import { pool } from '../db/client.ts';
import { seedPlatformGuidance } from '../modules/knowledge/seed.ts';
try{console.log(`Added ${await seedPlatformGuidance()} platform guidance entries; existing edits preserved.`);}finally{await pool.end();}
