import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import type { Listing } from '../catalog/repository.ts';

type Profile = {
  locale: 'en'|'am'; timeZone: string; residence: string | null; education: string | null; citizenships: string[];
  targets: string[]; fields: string[]; tests: { code: string; score: number; takenOn: string | null }[]; reminders: boolean;
};

const initial: Profile = {
  locale: 'en', timeZone: 'Africa/Addis_Ababa', residence: null, education: null, citizenships: [],
  targets: [], fields: [], tests: [], reminders: false,
};
const textArray = (values: string[]) => sql`ARRAY[${sql.join(values.map((value) => sql`${value}`),sql`, `)}]::text[]`;

export async function saveStudyProfile(user:string,profile:Pick<Profile,'residence'|'education'|'citizenships'|'targets'|'fields'|'tests'>){
  await db.transaction(async tx=>{
    await tx.execute(sql`INSERT INTO app.student_profiles(user_id,locale,time_zone,residence_country,education_level,target_degree_levels,field_codes)
      VALUES(${user},${initial.locale},${initial.timeZone},${profile.residence},${profile.education},${textArray(profile.targets)},${textArray(profile.fields)})
      ON CONFLICT(user_id) DO UPDATE SET residence_country=excluded.residence_country,education_level=excluded.education_level,
      target_degree_levels=excluded.target_degree_levels,field_codes=excluded.field_codes,updated_at=now()`);
    await tx.execute(sql`DELETE FROM app.student_citizenships WHERE user_id=${user}`);
    await tx.execute(sql`DELETE FROM app.student_test_results WHERE user_id=${user}`);
    for(const country of new Set(profile.citizenships))await tx.execute(sql`INSERT INTO app.student_citizenships(user_id,country) VALUES(${user},${country})`);
    for(const test of profile.tests)await tx.execute(sql`INSERT INTO app.student_test_results(user_id,test_code,score,taken_on) VALUES(${user},${test.code},${test.score},${test.takenOn})`);
  });
}

export async function savePreferences(user:string,preferences:Pick<Profile,'locale'|'timeZone'|'reminders'>){
  await db.transaction(async tx=>{
    await tx.execute(sql`INSERT INTO app.student_profiles(user_id,locale,time_zone) VALUES(${user},${preferences.locale},${preferences.timeZone})
      ON CONFLICT(user_id) DO UPDATE SET locale=excluded.locale,time_zone=excluded.time_zone,updated_at=now()`);
    await tx.execute(sql`INSERT INTO app.notification_preferences(user_id,channel,purpose,enabled) VALUES(${user},'email','deadline_updates',${preferences.reminders})
      ON CONFLICT(user_id,channel,purpose) DO UPDATE SET enabled=excluded.enabled,updated_at=now()`);
  });
}

export async function readProfile(user: string) {
  const [profile] = (await db.execute<Profile>(sql`SELECT locale,time_zone AS "timeZone",residence_country AS residence,
    education_level AS education,target_degree_levels AS targets,field_codes AS fields,
    ARRAY(SELECT country::text FROM app.student_citizenships WHERE user_id=p.user_id ORDER BY country) AS citizenships,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('code',test_code,'score',score,'takenOn',taken_on)) FROM app.student_test_results WHERE user_id=p.user_id),'[]'::jsonb) AS tests,
    EXISTS(SELECT 1 FROM app.notification_preferences WHERE user_id=p.user_id AND channel='email' AND purpose='deadline_updates' AND enabled) AS reminders
    FROM app.student_profiles p WHERE p.user_id=${user}`)).rows;
  return profile || initial;
}

export async function saveProfile(user: string, profile: Profile) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`INSERT INTO app.student_profiles (user_id,locale,time_zone,residence_country,education_level,target_degree_levels,field_codes)
      VALUES (${user},${profile.locale},${profile.timeZone},${profile.residence},${profile.education},${textArray(profile.targets)},${textArray(profile.fields)})
      ON CONFLICT(user_id) DO UPDATE SET locale=excluded.locale,time_zone=excluded.time_zone,
        residence_country=excluded.residence_country,education_level=excluded.education_level,
        target_degree_levels=excluded.target_degree_levels,field_codes=excluded.field_codes,updated_at=now()`);
    await tx.execute(sql`DELETE FROM app.student_citizenships WHERE user_id=${user}`);
    await tx.execute(sql`DELETE FROM app.student_test_results WHERE user_id=${user}`);
    for (const country of new Set(profile.citizenships)) {
      await tx.execute(sql`INSERT INTO app.student_citizenships (user_id,country) VALUES (${user},${country})`);
    }
    for (const test of profile.tests) {
      await tx.execute(sql`INSERT INTO app.student_test_results (user_id,test_code,score,taken_on)
        VALUES (${user},${test.code},${test.score},${test.takenOn})`);
    }
    await tx.execute(sql`INSERT INTO app.notification_preferences (user_id,channel,purpose,enabled)
      VALUES (${user},'email','deadline_updates',${profile.reminders}) ON CONFLICT(user_id,channel,purpose)
      DO UPDATE SET enabled=excluded.enabled,updated_at=now()`);
  });
}

export async function matchListing(user: string, listing: Listing) {
  const [profile, { rows: rules }] = await Promise.all([readProfile(user),db.execute<{
    rule_type: string; definition: { countries?: string[]; levels?: string[]; test?: string; score?: number }; url: string;
  }>(sql`SELECT r.rule_type,r.definition,s.url FROM app.eligibility_rules r JOIN app.cycle_sources s ON s.id=r.source_id
    WHERE r.cycle_id=${listing.id} AND s.verified_at IS NOT NULL`)]);
  const fit = profile.targets.length ? (listing.degrees.some((degree) => profile.targets.includes(degree)) ? 'matches' : 'different') : 'unknown';
  const checks = rules.flatMap(({ rule_type: type, definition, url }) => {
    if (type === 'citizenship_allowed' && definition.countries?.length) {
      return [{ type, value: definition.countries.join(', '), status: profile.citizenships.length
        ? (profile.citizenships.some((country) => definition.countries!.includes(country)) ? 'meets' : 'missing') : 'verify', url }];
    }
    if (type === 'degree_level_required' && definition.levels?.length) {
      return [{ type, value: definition.levels.join(', '), status: profile.education
        ? (definition.levels.includes(profile.education) ? 'meets' : 'missing') : 'verify', url }];
    }
    if (type === 'english_score_minimum' && definition.test && typeof definition.score === 'number') {
      const test = profile.tests.find((entry) => entry.code === definition.test);
      return [{ type, value: `${definition.test} ${definition.score}`, status: test
        ? (test.score >= definition.score ? 'meets' : 'missing') : 'verify', url }];
    }
    return [];
  });
  return { fit, checks };
}
