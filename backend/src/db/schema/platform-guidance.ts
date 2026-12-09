import { integer,jsonb,pgSchema,text,timestamp,uuid } from 'drizzle-orm/pg-core';
export const platformGuidance=pgSchema('app').table('platform_guidance',{
 id:uuid('id').primaryKey().defaultRandom(),seedKey:text('seed_key'),locale:text('locale').notNull(),
 title:text('title').notNull(),body:text('body').notNull(),keywords:text('keywords').notNull().default(''),
 destination:text('destination').notNull().default('help'),state:text('state').notNull().default('draft'),
 revision:integer('revision').notNull().default(0),version:integer('version').notNull().default(1),published:jsonb('published'),
 publishedAt:timestamp('published_at',{withTimezone:true}),updatedAt:timestamp('updated_at',{withTimezone:true}).notNull().defaultNow(),
});
